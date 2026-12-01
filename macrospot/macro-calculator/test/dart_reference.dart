// Writes dart-reference.json: values from the Macrospot app's own Dart
// calculator (Macrospot/lib/domain/calculator.dart, with macros.dart and
// profile.dart), which calc.test.mjs pins the web port (../calc.js) to.
//
// The app files import package:meta only for @immutable, so run them with
// plain Dart from a scratch copy (nothing is written to the app's repo):
//   D=$(mktemp -d /tmp/macrospot-ref.XXXXXX) && cd "$D"
//   for f in calculator macros profile; do
//     sed -e "s#import 'package:meta/meta.dart';#import 'stub.dart';#" \
//         -e "s#import 'package:macrospot/domain/macros.dart';#import 'macros.dart';#" \
//         -e "s#import 'package:macrospot/domain/profile.dart';#import 'profile.dart';#" \
//         ~/code/Projects/Macrospot/lib/domain/$f.dart > $f.dart
//   done
//   printf "class Immutable { const Immutable(); }\nconst immutable = Immutable();\n" > stub.dart
//   cp <this file> . && dart dart_reference.dart > dart-reference.json
import 'dart:convert';

import 'calculator.dart';
import 'macros.dart';
import 'profile.dart';

const presets = [
  SplitPreset.balanced,
  SplitPreset.highProtein,
  SplitPreset.lowCarb,
  SplitPreset.lowFat,
];

/// [kcal, protein g, carbs g, fat g].
List<double> macros(Macros m) => [m.kcal, m.proteinG, m.carbsG, m.fatG];

/// What was typed. Imperial bodies give `lb`, `ft` and `in`; metric ones give
/// `kg` and `cm`. The conversion is the app's own (Units).
Profile profileOf(Map<String, dynamic> input) {
  final imperial = input['units'] == 'imperial';
  return Profile(
    sex: Sex.values.byName(input['sex'] as String),
    ageYears: input['age'] as int,
    heightCm: imperial
        ? Units.feetInchesToCm(input['ft'] as num, input['in'] as num)
        : (input['cm'] as num).toDouble(),
    weightKg: imperial
        ? Units.lbToKg((input['lb'] as num).toDouble())
        : (input['kg'] as num).toDouble(),
    activity: Activity.values.byName(input['activity'] as String),
    goal: Goal.values.byName(input['goal'] as String),
    bodyFatPercent: (input['body_fat'] as num?)?.toDouble(),
    imperial: imperial,
  );
}

Map<String, dynamic> run(Map<String, dynamic> input) {
  final p = profileOf(input);
  final first = MacroCalculator.compute(p, SplitPreset.balanced);
  return {
    'input': input,
    'height_cm': p.heightCm,
    'weight_kg': p.weightKg,
    'bmr': first.bmr,
    'maintenance': first.maintenance,
    'adjustment': first.adjustment,
    'goal_kcal': first.goalKcal,
    'floor_kcal': first.floorKcal,
    'floor_applied': first.floorApplied,
    'maintenance_only': first.maintenanceOnly,
    'used_body_fat': first.usedBodyFat,
    'targets': {
      for (final preset in presets)
        preset.name: macros(MacroCalculator.compute(p, preset).targets.macros),
    },
  };
}

Map<String, dynamic> metric(
  String sex,
  int age,
  num cm,
  num kg,
  String activity,
  String goal, {
  num? bodyFat,
}) => {
  'units': 'metric',
  'sex': sex,
  'age': age,
  'cm': cm,
  'kg': kg,
  'activity': activity,
  'goal': goal,
  if (bodyFat != null) 'body_fat': bodyFat,
};

Map<String, dynamic> imperial(
  String sex,
  int age,
  num ft,
  num inches,
  num lb,
  String activity,
  String goal, {
  num? bodyFat,
}) => {
  'units': 'imperial',
  'sex': sex,
  'age': age,
  'ft': ft,
  'in': inches,
  'lb': lb,
  'activity': activity,
  'goal': goal,
  if (bodyFat != null) 'body_fat': bodyFat,
};

void main() {
  // split() is run for every preset over 1,200 to 4,500 kcal, half grams
  // included (2,760 kcal at 35% is 241.5 g of protein).
  // Twelve people, picked so that both sexes, both unit systems, every
  // activity level, every goal, body fat, the floor and both ends of the age
  // range all appear at least once.
  final named = <Map<String, dynamic>>[
    imperial('male', 32, 5, 10, 175, 'moderate', 'maintain'),
    imperial('female', 28, 5, 4, 140, 'light', 'lose'),
    metric('male', 45, 180, 90, 'sedentary', 'loseFast'),
    metric('female', 35, 165, 62, 'active', 'gainSlow'),
    imperial('male', 22, 6, 2, 200, 'veryActive', 'gain'),
    metric('female', 60, 158, 55, 'sedentary', 'loseSlow'),
    metric('male', 30, 178, 82, 'active', 'lose', bodyFat: 18),
    imperial('female', 41, 5, 7, 165, 'moderate', 'loseSlow', bodyFat: 30),
    metric('female', 52, 152, 48, 'sedentary', 'loseFast'),
    imperial('male', 18, 5, 8, 150, 'light', 'gainSlow'),
    metric('female', 90, 160, 58, 'light', 'maintain'),
    metric('male', 38, 185, 95.5, 'veryActive', 'loseFast'),
  ];

  // Every sex, activity and goal for four bodies, two typed in each system,
  // one of each with body fat.
  final grid = <Map<String, dynamic>>[];
  for (final sex in Sex.values) {
    for (final activity in Activity.values) {
      for (final goal in Goal.values) {
        grid
          ..add(metric(sex.name, 33, 172.5, 70.4, activity.name, goal.name))
          ..add(
            metric(
              sex.name,
              57,
              168,
              77,
              activity.name,
              goal.name,
              bodyFat: 24.5,
            ),
          )
          ..add(imperial(sex.name, 25, 5, 3, 120, activity.name, goal.name))
          ..add(
            imperial(
              sex.name,
              47,
              5,
              11,
              185.5,
              activity.name,
              goal.name,
              bodyFat: 12,
            ),
          );
      }
    }
  }

  final out = {
    'min_age': MacroCalculator.minAge,
    'max_age': MacroCalculator.maxAge,
    'kcal_per_day_per_kg_per_week': MacroCalculator.kcalPerDayPerKgPerWeek,
    'floor': {
      for (final sex in Sex.values) sex.name: MacroCalculator.floorFor(sex),
    },
    'activity': {for (final a in Activity.values) a.name: a.factor},
    'goal': {
      for (final g in Goal.values)
        g.name: {
          'kg_per_week': g.kgPerWeek,
          'lb_per_week': MacroCalculator.lbPerWeek(g),
          'adjustment': MacroCalculator.adjustmentFor(g),
        },
    },
    'shares': {
      for (final preset in presets)
        preset.name: [
          MacroCalculator.shares(preset)!.protein,
          MacroCalculator.shares(preset)!.carbs,
          MacroCalculator.shares(preset)!.fat,
        ],
    },
    'kcal_per_gram': {
      'protein': Macros.kcalPerGramProtein,
      'carbs': Macros.kcalPerGramCarbs,
      'fat': Macros.kcalPerGramFat,
    },
    'units': {
      'kg_per_lb': Units.kgPerLb,
      'cm_per_inch': Units.cmPerInch,
      'cm_to_feet_inches': [
        for (final cm in [100.0, 152.4, 167.0, 177.8, 181.6, 182.87, 250.0])
          {
            'cm': cm,
            'feet': Units.cmToFeetInches(cm).feet,
            'inches': Units.cmToFeetInches(cm).inches,
          },
      ],
      'kg_to_lb': [
        for (final kg in [25.0, 62.0, 79.3786647, 320.0])
          {'kg': kg, 'lb': Units.kgToLb(kg)},
      ],
    },
    'round_kcal': [
      for (final kcal in [
        1200.0,
        1204.99,
        1205.0,
        1214.999999,
        1215.0,
        2759.5,
        2764.9999,
        2765.0,
        3144.37,
      ])
        {'kcal': kcal, 'rounded': MacroCalculator.roundKcal(kcal)},
    ],
    'custom': [
      for (final g in [
        [150.0, 200.0, 60.0],
        [180.4, 220.5, 70.5],
        [0.0, 0.0, 0.0],
        [99.5, 310.49, 44.5],
      ])
        {
          'typed': g,
          'macros': macros(
            MacroCalculator.custom(
              proteinG: g[0],
              carbsG: g[1],
              fatG: g[2],
            ).macros,
          ),
        },
    ],
  };
  // One case per line, so a changed number shows up as one changed line.
  String lines(Iterable<Object?> items) =>
      '[\n${items.map((e) => '    ${jsonEncode(e)}').join(',\n')}\n  ]';
  final head = const JsonEncoder.withIndent('  ').convert(out);
  final split = [
    for (var kcal = 1200.0; kcal <= 4500; kcal += 10)
      {
        'kcal': kcal,
        for (final preset in presets)
          preset.name: macros(MacroCalculator.split(kcal, preset).macros),
      },
  ];
  print(
    '${head.substring(0, head.lastIndexOf('}')).trimRight()},\n'
    '  "split": ${lines(split)},\n'
    '  "named": ${lines(named.map(run))},\n'
    '  "grid": ${lines(grid.map(run))}\n'
    '}',
  );
}

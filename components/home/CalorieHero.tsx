/**
 * CalorieHero — Home's one big card: the calorie ring, Target, Remaining and
 * how much of the goal is eaten, all together.
 *
 * It is drawn the way an instrument is: pure black like the canvas, with a thin
 * white edge. The ring and the Orbitron figures are exactly the ones Home already
 * had — this changes the surface they sit on, not what they say.
 */
import { AnimatedNumber, AppText, Ring, useColors } from "@/components/ui";
import { retroText } from "@/constants/RetroFont";
import { Gradients, Radius, Spacing, alpha } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import {
  EDGE_WHITE,
  HOME_ORANGE,
  INSTRUMENT_BLACK,
} from "./surface";

export interface CalorieHeroProps {
  /** Calories eaten today. */
  eaten: number;
  /** Today's calorie target. */
  target: number;
  /** Calories left to the target (never negative). */
  remaining: number;
  /** Whole percent of the target eaten, 0–100. */
  percent: number;
  /**
   * A rough day (services/smart/roughDay): today reads "eat well enough".
   * What was eaten and the target are still shown — they are facts — but the
   * countdown and the percentage chip, the pressure, step aside.
   */
  gentle?: boolean;
  /** When today's target isn't the usual one, what moved it: "+250 · hungrier week". */
  targetNote?: string | null;
  style?: StyleProp<ViewStyle>;
}

export function CalorieHero({ eaten, target, remaining, percent, gentle = false, targetNote, style }: CalorieHeroProps) {
  const { colors } = useColors();

  return (
    <View style={[styles.card, style]}>
      {/* The ring and this block are ONE centred group, not two things pinned
          to opposite edges of the card — stretched apart they read as two cards
          sharing a box. Stacked and centred, every width fits: this column is
          ~140pt on a 390pt screen and under 90pt on a small one, where a
          label-left/figure-right row would overflow or truncate its label. */}
      <View style={styles.row}>
        <Ring progress={percent / 100} size={132} strokeWidth={12} gradient={Gradients.calories}>
          <AnimatedNumber value={Math.round(eaten)} variant="metric" />
          <AppText variant="caption" color="tertiary" uppercase>
            kcal eaten
          </AppText>
        </Ring>

        <View style={styles.info}>
          <View style={styles.stat}>
            <AppText variant="caption" color="tertiary" uppercase align="center">
              Target
            </AppText>
            <AppText
              variant="headline"
              align="center"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={retroText}
            >
              {target.toLocaleString()}
              <AppText variant="footnote" color="tertiary" style={styles.unit}>
                {" "}
                kcal
              </AppText>
            </AppText>
            {targetNote ? (
              <AppText variant="caption" color="tertiary" align="center" numberOfLines={1} adjustsFontSizeToFit>
                {targetNote}
              </AppText>
            ) : null}
          </View>

          <View style={[styles.rule, { backgroundColor: colors.divider }]} />

          {gentle ? (
            <View style={styles.stat}>
              <AppText variant="caption" color="tertiary" uppercase align="center">
                Today
              </AppText>
              <AppText variant="callout" weight="700" align="center">
                Eat well enough
              </AppText>
            </View>
          ) : (
            <View style={styles.stat}>
              <AppText variant="caption" color="tertiary" uppercase align="center">
                Remaining
              </AppText>
              <AppText
                variant="headline"
                color="calories"
                align="center"
                numberOfLines={1}
                adjustsFontSizeToFit
                style={retroText}
              >
                {remaining.toLocaleString()}
                <AppText variant="footnote" color="tertiary" style={styles.unit}>
                  {" "}
                  kcal
                </AppText>
              </AppText>
            </View>
          )}
        </View>
      </View>

      {/* Keep the goal indicator on the plain card surface. */}
      <View style={styles.band}>
        <View style={styles.chip}>
          <Ionicons name={gentle ? "leaf" : "flame"} size={13} color={HOME_ORANGE} />
          <AppText variant="footnote" weight="700" color="#FFFFFF">
            {gentle ? "A gentle day" : `${percent}% of goal`}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: INSTRUMENT_BLACK,
    borderRadius: Radius.xxl,
    borderWidth: 1,
    borderColor: EDGE_WHITE,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xxl,
    paddingHorizontal: Spacing.xxl,
    paddingTop: Spacing.xxl,
  },
  info: { flexShrink: 1, gap: Spacing.md, alignItems: "center" },
  stat: { alignSelf: "stretch", gap: 1 },
  rule: { height: 1, alignSelf: "stretch" },
  // The unit sits a size under the Orbitron figure; 11 is the floor for text
  // that has to survive a large system font.
  unit: { fontSize: 11, lineHeight: 24 },
  band: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
    alignItems: "center",
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    borderWidth: 1,
    borderColor: alpha("#FFFFFF", 0.2),
  },
});

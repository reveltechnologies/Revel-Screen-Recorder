import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { USE_NATIVE_DRIVER } from '../lib/anim';
import { AVAILABLE_LOCALES, useI18n } from '../lib/i18n';
import {
  createDefaultSettings,
  formatOutputFileName,
  type AppSettings,
  type AudioSourceOption,
  type BallOpacityOption,
  type BitrateOption,
  type CountdownOption,
  type FpsOption,
  type ResolutionOption,
} from '../lib/settingsStore';
import { THEMES, type ThemePalette } from '../lib/themes';
import { APP_VERSION } from '../lib/updateCheck';
import { AnimatedButton } from './AnimatedButton';
import { CheckIcon } from './Icons';
import { SegmentedControl } from './SegmentedControl';
import { Switch } from './Switch';

const GITHUB_URL = 'https://github.com/reveltechnologies/Revel-Screen-Recorder';

interface SettingsPanelProps {
  settings: AppSettings;
  theme: ThemePalette;
  recordingsCount: number;
  onChangeSettings: (next: AppSettings) => void;
  onClearHistory: () => void;
}

export function SettingsPanel({
  settings,
  theme,
  recordingsCount,
  onChangeSettings,
  onClearHistory,
}: SettingsPanelProps) {
  const { t } = useI18n();
  const [showBallInfo, setShowBallInfo] = useState(false);
  const ballSubAnim = useRef(new Animated.Value(settings.showFloatingBall ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(ballSubAnim, {
      toValue: settings.showFloatingBall ? 1 : 0,
      duration: 180,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [settings.showFloatingBall, ballSubAnim]);

  const resolutions: { id: ResolutionOption; label: string }[] = [
    { id: 'original', label: t('settings.resolution.original') },
    { id: '1080', label: '1080p' },
    { id: '720', label: '720p' },
    { id: '480', label: '480p' },
  ];

  const fpsOptions: { id: FpsOption; label: string }[] = [
    { id: 60, label: '60' },
    { id: 30, label: '30' },
    { id: 24, label: '24' },
  ];

  const bitrateOptions: { id: BitrateOption; label: string }[] = [
    { id: 0, label: t('settings.bitrate.auto') },
    { id: 16, label: '16M' },
    { id: 12, label: '12M' },
    { id: 8, label: '8M' },
    { id: 4, label: '4M' },
  ];

  const countdownOptions: { id: CountdownOption; label: string }[] = [
    { id: 0, label: t('settings.countdown.off') },
    { id: 3, label: '3s' },
    { id: 5, label: '5s' },
  ];

  const opacityOptions: { id: BallOpacityOption; label: string }[] = [
    { id: 35, label: '35%' },
    { id: 55, label: '55%' },
    { id: 75, label: '75%' },
  ];

  const audioOptions: { id: AudioSourceOption; label: string }[] = [
    { id: 'none', label: t('audio.none') },
    { id: 'mic', label: t('audio.mic') },
    { id: 'app', label: t('audio.app') },
    { id: 'both', label: t('audio.both') },
  ];

  function handleReset() {
    const defaults = createDefaultSettings();
    onChangeSettings({
      ...defaults,
      language: settings.language,
      theme: settings.theme,
    });
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Language */}
      <View style={styles.section}>
        <Text style={[styles.sectionHead, { color: theme.textMuted }]}>
          {t('settings.language')}
        </Text>
        <SegmentedControl
          options={AVAILABLE_LOCALES.map((loc) => ({ id: loc.code, label: loc.nativeName }))}
          value={settings.language}
          onChange={(language) => onChangeSettings({ ...settings, language })}
          theme={theme}
          size="md"
        />
      </View>

      {/* Theme */}
      <View style={styles.section}>
        <Text style={[styles.sectionHead, { color: theme.textMuted }]}>
          {t('settings.theme')}
        </Text>
        <View>
          {THEMES.map((item, idx) => {
            const active = settings.theme === item.id;
            return (
              <AnimatedButton
                key={item.id}
                scaleTo={0.985}
                onPress={() => onChangeSettings({ ...settings, theme: item.id })}
                style={[
                  styles.themeRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: theme.border },
                ]}
              >
                <View style={styles.themeLeft}>
                  <View
                    style={[
                      styles.swatch,
                      { backgroundColor: item.swatch, borderColor: theme.borderStrong },
                    ]}
                  />
                  <Text style={[styles.rowLabel, { color: theme.text }]}>
                    {t(item.labelKey)}
                  </Text>
                </View>
                {active && <CheckIcon size={16} color={theme.accentText} />}
              </AnimatedButton>
            );
          })}
        </View>
      </View>

      {/* File name */}
      <View style={styles.section}>
        <Text style={[styles.sectionHead, { color: theme.textMuted }]}>
          {t('settings.fileNaming')}
        </Text>
        <View style={styles.namingGrid}>
          <View style={styles.namingCol}>
            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>
              {t('settings.prefix')}
            </Text>
            <TextInput
              value={settings.filePrefix}
              onChangeText={(filePrefix) => onChangeSettings({ ...settings, filePrefix })}
              placeholder="revel_"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderStrong,
                  color: theme.text,
                },
              ]}
            />
          </View>
          <View style={styles.namingCol}>
            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>
              {t('settings.suffix')}
            </Text>
            <TextInput
              value={settings.fileSuffix}
              onChangeText={(fileSuffix) => onChangeSettings({ ...settings, fileSuffix })}
              placeholder="_hd"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderStrong,
                  color: theme.text,
                },
              ]}
            />
          </View>
        </View>
        <Text style={[styles.monoMuted, { color: theme.textMuted }]} numberOfLines={1}>
          {formatOutputFileName(settings.filePrefix, settings.fileSuffix)}
        </Text>
      </View>

      {/* Defaults */}
      <View style={styles.section}>
        <Text style={[styles.sectionHead, { color: theme.textMuted }]}>
          {t('settings.defaults')}
        </Text>
        <View>
          <View style={styles.settingBlock}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>
              {t('settings.resolution')}
            </Text>
            <SegmentedControl
              options={resolutions}
              value={settings.resolution}
              onChange={(resolution) => onChangeSettings({ ...settings, resolution })}
              theme={theme}
            />
          </View>

          <View style={[styles.settingRowInline, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>{t('settings.fps')}</Text>
            <SegmentedControl
              options={fpsOptions}
              value={settings.fps}
              onChange={(fps) => onChangeSettings({ ...settings, fps })}
              theme={theme}
              compact
            />
          </View>

          <View style={[styles.settingBlock, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>{t('settings.bitrate')}</Text>
            <SegmentedControl
              options={bitrateOptions}
              value={settings.bitrateMbps}
              onChange={(bitrateMbps) => onChangeSettings({ ...settings, bitrateMbps })}
              theme={theme}
            />
          </View>

          <View style={[styles.settingRowInline, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>{t('settings.countdown')}</Text>
            <SegmentedControl
              options={countdownOptions}
              value={settings.countdownSec}
              onChange={(countdownSec) => onChangeSettings({ ...settings, countdownSec })}
              theme={theme}
              compact
            />
          </View>

          <View style={[styles.settingBlock, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={[styles.rowLabel, { color: theme.text }]}>{t('audio.label')}</Text>
            <SegmentedControl
              options={audioOptions}
              value={settings.defaultAudioSource}
              onChange={(defaultAudioSource) =>
                onChangeSettings({ ...settings, defaultAudioSource })
              }
              theme={theme}
            />
          </View>

          <View style={[styles.settingRowInline, { borderTopWidth: 1, borderTopColor: theme.border }]}>
            <View style={styles.labelWithInfo}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>
                {t('settings.floatingBall')}
              </Text>
              <Pressable
                onPress={() => setShowBallInfo((prev) => !prev)}
                accessibilityLabel={t('settings.floatingBallInfo')}
                hitSlop={8}
                style={[
                  styles.infoBadge,
                  {
                    borderColor: showBallInfo ? theme.accent : theme.borderStrong,
                    backgroundColor: showBallInfo ? theme.accentSoft : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.infoBadgeText,
                    { color: showBallInfo ? theme.accentText : theme.textMuted },
                  ]}
                >
                  i
                </Text>
              </Pressable>
            </View>
            <Switch
              checked={settings.showFloatingBall}
              onChange={(showFloatingBall) => onChangeSettings({ ...settings, showFloatingBall })}
              theme={theme}
              accessibilityLabel={t('settings.floatingBall')}
            />
          </View>

          {showBallInfo && (
            <Text style={[styles.infoText, { color: theme.textMuted }]}>
              {t('settings.floatingBallInfo')}
            </Text>
          )}

          {settings.showFloatingBall && (
            <Animated.View
              style={{
                opacity: ballSubAnim,
                transform: [
                  {
                    translateY: ballSubAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-6, 0],
                    }),
                  },
                ],
              }}
            >
              <View
                style={[
                  styles.settingRowInline,
                  { borderTopWidth: 1, borderTopColor: theme.border },
                ]}
              >
                <Text style={[styles.rowLabel, { color: theme.text }]}>
                  {t('settings.ballOpacity')}
                </Text>
                <SegmentedControl
                  options={opacityOptions}
                  value={settings.ballOpacity}
                  onChange={(ballOpacity) => onChangeSettings({ ...settings, ballOpacity })}
                  theme={theme}
                  compact
                />
              </View>
            </Animated.View>
          )}

          <ToggleRow
            label={t('settings.notifications')}
            checked={settings.showNotifications}
            theme={theme}
            borderTop
            onChange={(showNotifications) => onChangeSettings({ ...settings, showNotifications })}
          />

          <ToggleRow
            label={t('settings.saveRecent')}
            checked={settings.rememberHistory}
            theme={theme}
            borderTop
            onChange={(rememberHistory) => onChangeSettings({ ...settings, rememberHistory })}
          />
        </View>

        <View style={styles.actionRow}>
          {recordingsCount > 0 && (
            <AnimatedButton
              onPress={onClearHistory}
              containerStyle={styles.flexBtn}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderStrong,
                },
              ]}
            >
              <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
                {t('settings.clearHistory', { count: recordingsCount })}
              </Text>
            </AnimatedButton>
          )}
          <AnimatedButton
            onPress={handleReset}
            containerStyle={styles.flexBtn}
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderStrong,
              },
            ]}
          >
            <Text style={[styles.secondaryBtnText, { color: theme.text }]}>
              {t('common.reset')}
            </Text>
          </AnimatedButton>
        </View>
      </View>

      {/* Footer */}
      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <Text style={[styles.footerText, { color: theme.textMuted }]}>v{APP_VERSION}</Text>
        <Pressable onPress={() => void Linking.openURL(GITHUB_URL)}>
          <Text style={[styles.footerText, { color: theme.textMuted }]}>GitHub</Text>
        </Pressable>
        <Pressable onPress={() => void Linking.openURL(`${GITHUB_URL}/blob/main/PRIVACY_POLICY.md`)}>
          <Text style={[styles.footerText, { color: theme.textMuted }]}>
            {t('settings.privacy')}
          </Text>
        </Pressable>
        <Pressable onPress={() => void Linking.openURL(`${GITHUB_URL}/blob/main/SECURITY.md`)}>
          <Text style={[styles.footerText, { color: theme.textMuted }]}>
            {t('settings.security')}
          </Text>
        </Pressable>
        <Pressable onPress={() => void Linking.openURL(`${GITHUB_URL}/blob/main/LICENSE`)}>
          <Text style={[styles.footerText, { color: theme.textMuted }]}>GPL-3.0</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

interface ToggleRowProps {
  label: string;
  checked: boolean;
  theme: ThemePalette;
  borderTop?: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ label, checked, theme, borderTop, onChange }: ToggleRowProps) {
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      style={[
        styles.settingRowInline,
        borderTop && { borderTopWidth: 1, borderTopColor: theme.border },
      ]}
    >
      <Text style={[styles.rowLabel, { color: theme.text, flex: 1 }]}>{label}</Text>
      <Switch checked={checked} onChange={onChange} theme={theme} accessibilityLabel={label} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    gap: 24,
    paddingBottom: 20,
  },
  section: {
    gap: 8,
  },
  sectionHead: {
    fontSize: 12,
    fontWeight: '500',
  },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 12,
  },
  themeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  swatch: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  rowLabel: {
    fontSize: 14,
  },
  labelWithInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  infoBadge: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 13,
  },
  infoText: {
    fontSize: 12,
    lineHeight: 17,
    paddingBottom: 10,
  },
  settingBlock: {
    paddingVertical: 10,
    gap: 8,
  },
  settingRowInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
  },
  namingGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  namingCol: {
    flex: 1,
    gap: 4,
  },
  inputLabel: {
    fontSize: 12,
  },
  input: {
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 14,
  },
  monoMuted: {
    fontSize: 12,
    fontFamily: 'monospace',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 6,
  },
  flexBtn: {
    flex: 1,
  },
  secondaryBtn: {
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  footerText: {
    fontSize: 12,
  },
});

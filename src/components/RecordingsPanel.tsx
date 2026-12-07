import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../lib/i18n';
import { formatBytes, formatDuration, type RecordingEntry } from '../lib/recordingsStore';
import type { ThemePalette } from '../lib/themes';
import { AnimatedButton } from './AnimatedButton';
import { PlayIcon, RecordingsIcon, ShareIcon, TrashIcon } from './Icons';

interface RecordingsPanelProps {
  entries: RecordingEntry[];
  theme: ThemePalette;
  compact?: boolean;
  title?: string;
  onPlay: (entry: RecordingEntry) => void;
  onShare: (entry: RecordingEntry) => void;
  onDelete: (entry: RecordingEntry) => void;
  onClear: () => void;
}

export function RecordingsPanel({
  entries,
  theme,
  compact = false,
  title,
  onPlay,
  onShare,
  onDelete,
  onClear,
}: RecordingsPanelProps) {
  const { t } = useI18n();

  if (entries.length === 0) {
    if (compact) return null;
    return (
      <View style={styles.emptyWrap}>
        <View style={[styles.emptyIcon, { backgroundColor: theme.surface }]}>
          <RecordingsIcon size={24} color={theme.textMuted} />
        </View>
        <Text style={[styles.emptyTitle, { color: theme.textMuted }]}>
          {t('recordings.empty')}
        </Text>
      </View>
    );
  }

  const listContent = (
    <View style={[styles.list, { borderTopColor: theme.border }]}>
      {entries.map((item) => (
        <View key={item.id} style={[styles.row, { borderBottomColor: theme.border }]}>
          <View style={styles.rowInfo}>
            <Text style={[styles.fileName, { color: theme.text }]} numberOfLines={1}>
              {item.fileName}
            </Text>
            <Text style={[styles.meta, { color: theme.textMuted }]} numberOfLines={1}>
              {formatDuration(item.durationSec)} · {formatBytes(item.sizeBytes)}
            </Text>
          </View>

          <View style={styles.rowActions}>
            <AnimatedButton
              onPress={() => onPlay(item)}
              accessibilityLabel={t('common.play')}
              scaleTo={0.88}
              style={styles.iconBtn}
            >
              <PlayIcon size={15} color={theme.accentText} />
            </AnimatedButton>
            <AnimatedButton
              onPress={() => onShare(item)}
              accessibilityLabel={t('common.share')}
              scaleTo={0.88}
              style={styles.iconBtn}
            >
              <ShareIcon size={15} color={theme.textMuted} />
            </AnimatedButton>
            <AnimatedButton
              onPress={() => onDelete(item)}
              accessibilityLabel={t('common.delete')}
              scaleTo={0.88}
              style={styles.iconBtn}
            >
              <TrashIcon size={15} color={theme.textMuted} />
            </AnimatedButton>
          </View>
        </View>
      ))}
    </View>
  );

  return (
    <View style={compact ? styles.compactSection : styles.fullSection}>
      <View style={styles.headerRow}>
        <Text style={[styles.sectionHead, { color: theme.textMuted }]}>
          {title ?? t('recordings.count', { count: entries.length })}
        </Text>
        <AnimatedButton onPress={onClear} style={styles.clearBtn}>
          <Text style={[styles.clearText, { color: theme.textMuted }]}>{t('common.clear')}</Text>
        </AnimatedButton>
      </View>

      {compact ? (
        listContent
      ) : (
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {listContent}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fullSection: {
    flex: 1,
    gap: 8,
  },
  compactSection: {
    gap: 6,
  },
  scroll: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionHead: {
    fontSize: 12,
    fontWeight: '500',
  },
  clearBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  clearText: {
    fontSize: 12,
    fontWeight: '500',
  },
  list: {
    borderTopWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '500',
  },
  meta: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '500',
  },
});

import { useThemedStyles, usePalette } from '@/hooks/use-app-theme';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton, Icon } from '@/components/ui-kit';
import { AiCreditSummary } from '@/components/ai-credit-summary';
import { useAiCredits } from '@/hooks/use-ai-credits';
import { router } from 'expo-router';
import { radius, shadows, spacing, type Palette } from '@/constants/design';
import { MONETIZATION_ENABLED } from '@/constants/monetization';
import { api, getApiErrorMessage } from '@/services/api';
import type { AiChatData, AiMessage, ApiResponse } from '@/types/api';
import { formatMoney } from '@/utils/format';

const suggestions = ['Berapa pengeluaran saya bulan ini?', 'Apa tugas saya hari ini?', 'Catat hutang ke Andi 100 ribu'];

export default function AiScreen() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  const credits = useAiCredits();
  const client = useQueryClient();
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const listRef = useRef<FlatList<AiMessage>>(null);

  const chat = useMutation({
    mutationFn: async (text: string) => {
      const response = await api.post<ApiResponse<AiChatData>>('/ai/chat', { message: text, conversation_id: conversationId });
      return response.data.data;
    },
    onSettled: () => {
      if (MONETIZATION_ENABLED) void client.invalidateQueries({ queryKey: ['ai-credits'] });
    },
    onSuccess: (data) => {
      setConversationId(data.conversation_id);
      setMessages((current) => [...current, data.message]);
    },
    onError: (error, text) => {
      setMessages((current) => current.slice(0, -1));
      setMessage(text);
      Alert.alert('AI belum dapat menjawab', getApiErrorMessage(error));
    },
  });

  useEffect(() => {
    if (messages.length || chat.isPending) setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  }, [messages, chat.isPending]);

  function send(text = message) {
    const clean = text.trim();
    if (!clean || chat.isPending) return;
    if (MONETIZATION_ENABLED && (!credits.data || (!credits.data.unlimited && (credits.data.remaining ?? 0) < 1))) {
      router.push('/settings/plan');
      return;
    }
    setMessage('');
    setMessages((current) => [...current, { id: -Date.now(), role: 'user', content: clean, action: null, created_at: new Date().toISOString() }]);
    chat.mutate(clean);
  }

  return <SafeAreaView edges={['top']} style={styles.safe}>
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>
      <View style={styles.header}>
        <View style={styles.brand}><View style={styles.logo}><Icon name="message-square" color={palette.primary} size={20} /></View><View><Text style={styles.title}>Asisten AI</Text><View style={styles.statusRow}><View style={styles.statusDot} /><Text style={styles.status}>Siap membantu</Text></View></View></View>
        {messages.length ? <Pressable accessibilityRole="button" accessibilityLabel="Mulai percakapan baru" disabled={chat.isPending} onPress={() => { setMessages([]); setConversationId(null); }} style={[styles.newButton, chat.isPending && styles.disabled]}><Icon name="plus" color={palette.ink} size={18} /></Pressable> : null}
      </View>
      {MONETIZATION_ENABLED ? <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}><AiCreditSummary /></View> : null}
      <FlatList showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} ref={listRef} data={messages} keyExtractor={(item) => String(item.id)} keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.list, !messages.length && styles.emptyList]} ListEmptyComponent={<Welcome onSelect={send} />} ListFooterComponent={chat.isPending ? <TypingBubble /> : null} renderItem={({ item }) => <MessageBubble message={item} onActionUpdated={(updated) => setMessages((current) => current.map((entry) => entry.id === updated.id ? updated : entry))} />} />
      <View style={styles.composerWrap}>
        {MONETIZATION_ENABLED && credits.data && !credits.data.unlimited && credits.data.remaining === 0 ? <AppButton label={credits.data.access_required ? 'Lihat akses NARA AI' : 'Lihat paket dan kredit AI'} variant="secondary" onPress={() => router.push('/settings/plan')} /> : null}
        <View style={styles.composer}>
        <TextInput value={message} onChangeText={setMessage} editable={!chat.isPending} multiline maxLength={4000} placeholder="Tulis pesan…" placeholderTextColor={palette.disabled} style={styles.input} onSubmitEditing={() => send()} blurOnSubmit={false} />
        <Pressable accessibilityRole="button" accessibilityLabel="Kirim pesan" disabled={!message.trim() || chat.isPending} onPress={() => send()} style={[styles.send, (!message.trim() || chat.isPending) && styles.sendDisabled]}><Icon name="arrow-up" color="#FFFFFF" size={18} /></Pressable>
      </View><Text style={styles.disclaimer}>AI dapat keliru. Periksa rincian sebelum menyimpan.</Text></View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

function Welcome({ onSelect }: { onSelect: (text: string) => void }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  return <View style={styles.welcome}><View style={styles.heroIcon}><Icon name="message-square" color={palette.primary} size={26} /></View><Text style={styles.welcomeTitle}>Ada yang bisa dibantu?</Text><Text style={styles.welcomeText}>Tanyakan keuangan dan tugasmu, atau minta AI membuat catatan baru.</Text><View style={styles.suggestions}>{suggestions.map((text) => <Pressable key={text} onPress={() => onSelect(text)} style={styles.suggestion}><Text style={styles.suggestionText}>{text}</Text><Icon name="chevron-right" color={palette.primary} size={18} /></Pressable>)}</View></View>;
}

function MessageBubble({ message, onActionUpdated }: { message: AiMessage; onActionUpdated: (message: AiMessage) => void }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  return <View style={[styles.messageRow, message.role === 'user' && styles.userRow]}>{message.role === 'assistant' ? <View style={styles.miniLogo}><Icon name="message-square" color={palette.primary} size={14} /></View> : null}<View style={styles.messageColumn}><View style={[styles.bubble, message.role === 'user' ? styles.userBubble : styles.assistantBubble]}><Text style={[styles.bubbleText, message.role === 'user' && styles.userText]}>{message.content}</Text></View>{message.action ? <ActionCard message={message} onUpdated={onActionUpdated} /> : null}</View></View>;
}

function ActionCard({ message, onUpdated }: { message: AiMessage; onUpdated: (message: AiMessage) => void }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  const action = message.action!;
  const queryClient = useQueryClient();
  const confirm = useMutation({
    mutationFn: async (confirmed: boolean) => {
      const response = await api.post<ApiResponse<AiMessage>>(`/ai/messages/${message.id}/confirm`, { confirmed });
      return response.data.data;
    },
    onSuccess: async (updated) => {
      onUpdated(updated);
      if (updated.action?.status === 'confirmed') await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['transactions'] }),
        queryClient.invalidateQueries({ queryKey: ['financial-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['debts'] }),
        queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      ]);
    },
    onError: (error) => Alert.alert('Keputusan belum tersimpan', getApiErrorMessage(error)),
  });
  const isTransaction = action.name === 'create_transaction';
  const isDebt = action.name === 'create_debt';
  const statusLabel = action.status === 'confirmed' ? 'Tersimpan' : 'Dibatalkan';

  const eyebrow = isTransaction ? 'USULAN TRANSAKSI' : isDebt ? 'USULAN HUTANG / PIUTANG' : 'USULAN TUGAS';
  const title = isTransaction ? (action.data.type === 'income' ? 'Pemasukan' : 'Pengeluaran') : isDebt ? (action.data.type === 'debt' ? 'Saya berhutang' : 'Piutang saya') : String(action.data.title);

  return <View style={styles.actionCard}><View style={styles.actionHead}><View style={styles.actionIcon}><Icon name={isTransaction || isDebt ? 'receipt' : 'check-square'} color={palette.primary} size={18} /></View><View style={styles.actionGrow}><Text style={styles.actionEyebrow}>{eyebrow}</Text><Text style={styles.actionTitle}>{title}</Text></View>{action.status !== 'pending' ? <View style={[styles.badge, action.status === 'confirmed' ? styles.savedBadge : styles.cancelBadge]}><Text style={styles.badgeText}>{statusLabel}</Text></View> : null}</View>
    {isTransaction ? <><Detail label="Nominal" value={formatMoney(Number(action.data.amount))} strong /><Detail label="Kategori" value={String(action.data.category)} /><Detail label="Tanggal" value={String(action.data.transaction_date)} />{action.data.description ? <Detail label="Catatan" value={String(action.data.description)} /> : null}</> : isDebt ? <><Detail label="Nominal" value={formatMoney(Number(action.data.amount))} strong /><Detail label="Nama" value={String(action.data.person_name)} /><Detail label="Jatuh tempo" value={action.data.due_date ? String(action.data.due_date) : 'Tanpa jatuh tempo'} />{action.data.description ? <Detail label="Catatan" value={String(action.data.description)} /> : null}</> : <><Detail label="Prioritas" value={priorityLabel(String(action.data.priority ?? 'medium'))} /><Detail label="Deadline" value={action.data.deadline ? String(action.data.deadline) : 'Tanpa deadline'} />{action.data.description ? <Detail label="Catatan" value={String(action.data.description)} /> : null}</>}
    {action.status === 'pending' ? <View style={styles.actionButtons}><Pressable disabled={confirm.isPending} onPress={() => confirm.mutate(false)} style={styles.cancelButton}><Text style={styles.cancelText}>Batal</Text></Pressable><Pressable disabled={confirm.isPending} onPress={() => confirm.mutate(true)} style={styles.confirmButton}>{confirm.isPending ? <ActivityIndicator color="#FFF" /> : <Text style={styles.confirmText}>Simpan</Text>}</Pressable></View> : null}</View>;
}

function Detail({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  const styles = useThemedStyles(createStyles);

  return <View style={styles.detail}><Text style={styles.detailLabel}>{label}</Text><Text style={[styles.detailValue, strong && styles.detailStrong]}>{value}</Text></View>;
}

function TypingBubble() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  return <View style={styles.messageRow}><View style={styles.miniLogo}><Icon name="message-square" color={palette.primary} size={14} /></View><View style={[styles.bubble, styles.assistantBubble, styles.typing]}><ActivityIndicator size="small" color={palette.primary} /><Text style={styles.typingText}>Sedang memahami…</Text></View></View>;
}

function priorityLabel(priority: string) { return priority === 'high' ? 'Tinggi' : priority === 'low' ? 'Rendah' : 'Sedang'; }

const createStyles = (palette: Palette) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background }, flex: { flex: 1 }, disabled: { opacity: .45 }, header: { minHeight: 64, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: palette.border, backgroundColor: palette.surface },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 }, logo: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center' }, title: { color: palette.ink, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 }, statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }, statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.primary }, status: { color: palette.inkMuted, fontSize: 12, fontWeight: '500' },
  newButton: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, ...shadows.softCard }, list: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: spacing.lg, paddingBottom: spacing.xl, gap: 14 }, emptyList: { flexGrow: 1, justifyContent: 'center' },
  welcome: { alignItems: 'center', gap: 8 }, heroIcon: { width: 56, height: 56, borderRadius: radius.lg, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 }, welcomeTitle: { color: palette.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 }, welcomeText: { color: palette.inkMuted, fontSize: 14, lineHeight: 20, fontWeight: '500', textAlign: 'center', maxWidth: 310 }, suggestions: { width: '100%', gap: 10, marginTop: 14 }, suggestion: { minHeight: 50, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.pill, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', ...shadows.softCard }, suggestionText: { color: palette.ink, flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  messageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 }, userRow: { justifyContent: 'flex-end' }, miniLogo: { width: 30, height: 30, borderRadius: radius.sm, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center' }, messageColumn: { maxWidth: '84%', gap: 8 }, bubble: { borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 12 }, assistantBubble: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderTopLeftRadius: 6, ...shadows.softCard }, userBubble: { backgroundColor: palette.primary, borderTopRightRadius: 6, ...shadows.btn }, bubbleText: { color: palette.ink, fontSize: 14, lineHeight: 20, fontWeight: '500' }, userText: { color: palette.onPrimary, fontWeight: '600' }, typing: { flexDirection: 'row', gap: 8, alignItems: 'center' }, typingText: { color: palette.inkMuted, fontSize: 13, fontWeight: '500' },
  actionCard: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.xl, padding: 16, gap: 10, ...shadows.softCard }, actionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 2 }, actionIcon: { width: 38, height: 38, borderRadius: radius.md, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center' }, actionGrow: { flex: 1 }, actionEyebrow: { color: palette.primary, fontSize: 10, fontWeight: '700', letterSpacing: .8 }, actionTitle: { color: palette.ink, fontSize: 16, fontWeight: '800', marginTop: 1 },
  detail: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 8 }, detailLabel: { color: palette.inkMuted, fontSize: 12, fontWeight: '500' }, detailValue: { color: palette.ink, fontSize: 13, fontWeight: '700', flexShrink: 1, textAlign: 'right' }, detailStrong: { fontSize: 15, color: palette.primary, fontWeight: '800', fontVariant: ['tabular-nums'] }, actionButtons: { flexDirection: 'row', gap: 8, marginTop: 4 }, cancelButton: { flex: 1, minHeight: 42, backgroundColor: palette.surfaceMuted, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }, cancelText: { color: palette.inkMuted, fontSize: 13, fontWeight: '700' }, confirmButton: { flex: 1.5, minHeight: 42, backgroundColor: palette.primary, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', ...shadows.btn }, confirmText: { color: palette.onPrimary, fontSize: 13, fontWeight: '700' }, badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }, savedBadge: { backgroundColor: palette.primarySoft }, cancelBadge: { backgroundColor: palette.surfaceMuted }, badgeText: { color: palette.ink, fontSize: 10, fontWeight: '700' },
  composerWrap: { paddingHorizontal: spacing.lg, paddingTop: 8, paddingBottom: Platform.OS === 'ios' ? 92 : 88, backgroundColor: palette.background }, composer: { width: '100%', maxWidth: 680, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: palette.border, borderRadius: radius.pill, padding: 6, paddingLeft: 18, backgroundColor: palette.surface, ...shadows.softCard }, input: { flex: 1, maxHeight: 100, minHeight: 38, paddingVertical: 7, color: palette.ink, fontSize: 14, fontWeight: '500', textAlignVertical: 'center' }, send: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center', ...shadows.btn }, sendDisabled: { backgroundColor: palette.disabled, shadowOpacity: 0, elevation: 0 }, disclaimer: { color: palette.inkMuted, fontSize: 11, fontWeight: '500', textAlign: 'center', marginTop: 6 },
});

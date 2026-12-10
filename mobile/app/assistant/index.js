import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { assistantService } from '../../services/assistantService';

const SUGGESTED_QUESTIONS = [
  'What are the common side effects of Metformin?',
  'Summarize Phase III lung cancer trials.',
  'Explain the clinical significance of BRCA1.',
  'What are the regulatory updates for Aspirin?',
  'Compare Sotorasib and Adagrasib.',
];

export default function AIAssistantScreen() {
  const [messages, setMessages] = useState([
    {
      id: 'init-1',
      role: 'assistant',
      content:
        'Hello Doctor. I am **PharmaOS AI**, your specialized pharmaceutical research intelligence assistant. I analyze molecular pharmacology, ClinicalTrials.gov registries, and regulatory updates.\n\nHow can I support your drug discovery or oncology research today?',
      sources: [
        { title: 'OpenFDA Drug Label Compendium', source_type: 'FDA' },
        { title: 'ClinicalTrials.gov Registry', source_type: 'ClinicalTrials.gov' },
      ],
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const scrollViewRef = useRef();

  const handleSendMessage = async (textToSend) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isLoading) return;

    setInputMessage('');
    const userMsg = {
      id: String(Date.now()),
      role: 'user',
      content: text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const response = await assistantService.sendMessage(text, conversationId);
      if (response.conversation_id) {
        setConversationId(response.conversation_id);
      }
      const assistantMsg = {
        id: String(response.id || Date.now() + 1),
        role: 'assistant',
        content: response.content,
        sources: response.sources || [],
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 2),
          role: 'assistant',
          content: 'I encountered a communication timeout with the research backend. Please ensure the FastAPI server is reachable.',
          sources: [],
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearHistory = async () => {
    await assistantService.clearHistory().catch(() => {});
    setMessages([
      {
        id: 'init-cleared',
        role: 'assistant',
        content: 'Conversation history cleared. Ready for your next research inquiry.',
        sources: [],
      },
    ]);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      style={styles.container}
    >
      {/* Top Controls Bar */}
      <View style={styles.topBar}>
        <View style={styles.aiBadge}>
          <Ionicons name="sparkles" size={14} color={colors.primary} />
          <Text style={styles.aiBadgeText}>GPT-4o & BioMed Knowledge Engine</Text>
        </View>

        <TouchableOpacity style={styles.clearBtn} onPress={handleClearHistory} activeOpacity={0.7}>
          <Ionicons name="trash-outline" size={16} color={colors.textSecondary} />
          <Text style={styles.clearText}>Clear</Text>
        </TouchableOpacity>
      </View>

      {/* Messages ScrollView */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesScroll}
        contentContainerStyle={styles.messagesContent}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((msg) => (
          <View
            key={msg.id}
            style={[
              styles.messageBubbleWrapper,
              msg.role === 'user' ? styles.userBubbleWrap : styles.assistantBubbleWrap,
            ]}
          >
            <View
              style={[
                styles.bubble,
                msg.role === 'user' ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <Text
                style={[
                  styles.messageText,
                  msg.role === 'user' ? styles.userText : styles.assistantText,
                ]}
              >
                {msg.content}
              </Text>

              {/* Source citations */}
              {msg.sources && msg.sources.length > 0 && (
                <View style={styles.sourcesContainer}>
                  <Text style={styles.sourcesHeader}>VERIFIED SOURCES & REGISTRIES:</Text>
                  <View style={styles.sourcePillsRow}>
                    {msg.sources.map((s, idx) => (
                      <View key={idx} style={styles.sourcePill}>
                        <Ionicons name="link-outline" size={11} color={colors.primary} style={{ marginRight: 3 }} />
                        <Text style={styles.sourcePillText}>{s.title}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </View>
        ))}

        {isLoading && (
          <View style={[styles.messageBubbleWrapper, styles.assistantBubbleWrap]}>
            <View style={[styles.bubble, styles.assistantBubble, styles.loadingBubble]}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.loadingText}>Synthesizing clinical trial records & PubMed data...</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Suggested Questions Chips */}
      <View style={styles.suggestionsWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsScroll}>
          {SUGGESTED_QUESTIONS.map((q, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.suggestionChip}
              onPress={() => handleSendMessage(q)}
              disabled={isLoading}
              activeOpacity={0.8}
            >
              <Text style={styles.suggestionText} numberOfLines={1}>{q}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Chat Input Bar */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.chatInput}
          value={inputMessage}
          onChangeText={setInputMessage}
          placeholder="Ask about side effects, trials, biomarkers, SMILES..."
          placeholderTextColor={colors.textSecondary}
          multiline
        />

        <TouchableOpacity
          style={[styles.sendButton, (!inputMessage.trim() || isLoading) && styles.sendButtonDisabled]}
          onPress={() => handleSendMessage()}
          disabled={!inputMessage.trim() || isLoading}
          activeOpacity={0.85}
        >
          <Ionicons name="arrow-up" size={20} color={colors.white} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  aiBadgeText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    marginLeft: 4,
    fontSize: 10,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 6,
  },
  clearText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: 3,
  },
  messagesScroll: {
    flex: 1,
  },
  messagesContent: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  messageBubbleWrapper: {
    marginBottom: spacing.md,
    maxWidth: '88%',
  },
  userBubbleWrap: {
    alignSelf: 'flex-end',
  },
  assistantBubbleWrap: {
    alignSelf: 'flex-start',
  },
  bubble: {
    borderRadius: spacing.radiusMedium,
    padding: spacing.md,
    ...spacing.shadowSubtle,
  },
  userBubble: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: colors.card,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  loadingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadingText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: 8,
  },
  messageText: {
    ...typography.bodyMedium,
    lineHeight: 22,
  },
  userText: {
    color: colors.white,
  },
  assistantText: {
    color: colors.textPrimary,
  },
  sourcesContainer: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  sourcesHeader: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
    fontSize: 9,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  sourcePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 6,
    marginBottom: 4,
  },
  sourcePillText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
    fontSize: 10,
  },
  suggestionsWrapper: {
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  suggestionsScroll: {
    paddingHorizontal: spacing.base,
  },
  suggestionChip: {
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginRight: 8,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  suggestionText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    paddingHorizontal: spacing.base,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  chatInput: {
    flex: 1,
    ...typography.bodyMedium,
    color: colors.textPrimary,
    backgroundColor: colors.background,
    borderRadius: 20,
    paddingHorizontal: spacing.base,
    paddingVertical: 8,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: spacing.sm,
    ...spacing.shadowSubtle,
  },
  sendButtonDisabled: {
    backgroundColor: colors.border,
  },
});

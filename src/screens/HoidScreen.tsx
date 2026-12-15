import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform } from 'react-native';

interface Message {
  id: string;
  sender: 'user' | 'hoid';
  text: string;
}

const UNAVAILABLE = 'Hoid está temporalmente en silencio: el servicio autenticado de respuestas todavía no está conectado. No se utilizará el progreso local para autorizar información narrativa.';

export const HoidScreen: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', sender: 'hoid', text: UNAVAILABLE }
  ]);
  const [input, setInput] = useState('');

  const sendMessage = () => {
    const question = input.trim();
    if (!question) return;
    setMessages(previous => [
      ...previous,
      { id: String(Date.now()), sender: 'user', text: question },
      { id: String(Date.now() + 1), sender: 'hoid', text: UNAVAILABLE }
    ]);
    setInput('');
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>HOID (SAGAZ)</Text>
        <Text style={styles.headerSub}>Respuestas protegidas por progreso verificado</Text>
      </View>
      <FlatList
        data={messages}
        keyExtractor={message => message.id}
        contentContainerStyle={styles.chatList}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.sender === 'user' ? styles.userBubble : styles.hoidBubble]}>
            <Text style={styles.author}>{item.sender === 'user' ? 'TÚ' : 'HOID'}</Text>
            <Text style={styles.bubbleText}>{item.text}</Text>
          </View>
        )}
      />
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Escribe una pregunta..."
          placeholderTextColor="#64748b"
          value={input}
          onChangeText={setInput}
          onSubmitEditing={sendMessage}
          returnKeyType="send"
        />
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Enviar pregunta" style={styles.sendButton} onPress={sendMessage}>
          <Text style={styles.sendButtonText}>➔</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090d16' },
  header: { padding: 16, backgroundColor: '#0f172a', borderBottomWidth: 1, borderColor: '#1e293b' },
  headerTitle: { color: '#f8fafc', fontSize: 14, fontWeight: '900', letterSpacing: 1.5 },
  headerSub: { color: '#818cf8', fontSize: 11, marginTop: 4 },
  chatList: { padding: 16, paddingBottom: 20 },
  bubble: { padding: 14, borderRadius: 14, marginBottom: 12, maxWidth: '88%' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#0284c7' },
  hoidBubble: { alignSelf: 'flex-start', backgroundColor: '#1e1b4b', borderWidth: 1, borderColor: '#4338ca' },
  author: { fontSize: 9, fontWeight: '900', color: '#cbd5e1', marginBottom: 4 },
  bubbleText: { color: '#fff', fontSize: 13, lineHeight: 19 },
  inputContainer: { flexDirection: 'row', padding: 12, backgroundColor: '#0f172a', borderTopWidth: 1, borderColor: '#1e293b' },
  input: { flex: 1, backgroundColor: '#090d16', color: '#fff', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#334155', fontSize: 13 },
  sendButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#4f46e5', justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  sendButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' }
});

import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { askHoid } from '../services/hoidGateway';

interface Mensaje {
  id: string;
  emisor: 'usuario' | 'hoid';
  texto: string;
}

type HoidRuntimeConfig = {
  __HOID_API_URL__?: string;
  __HOID_ACCESS_TOKEN__?: string;
};

export const HoidScreen: React.FC = () => {
  const [cargando, setCargando] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([
    {
      id: '1',
      emisor: 'hoid',
      texto: 'Saludos, viajero. Para proteger tus descubrimientos, solo responderé cuando pueda consultar tu progreso mediante el servidor seguro de Hoid.'
    }
  ]);
  const [input, setInput] = useState('');

  const enviarMensaje = async () => {
    const textoUsuario = input.trim();
    if (!textoUsuario || cargando) return;

    setMensajes(prev => [...prev, {
      id: Date.now().toString(),
      emisor: 'usuario',
      texto: textoUsuario
    }]);
    setInput('');
    setCargando(true);

    // La URL y la sesión son configuración de la aplicación, nunca datos del modelo.
    // La sesión se conectará al proveedor de autenticación; no se acepta progreso del cliente.
    const runtime = globalThis as typeof globalThis & HoidRuntimeConfig;
    try {
      const result = await askHoid({
        message: textoUsuario,
        endpoint: runtime.__HOID_API_URL__,
        accessToken: runtime.__HOID_ACCESS_TOKEN__ ?? null
      });
      setMensajes(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        emisor: 'hoid',
        texto: result.answer
      }]);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : 'Hoid no puede verificar tu progreso ahora mismo. No se mostrará una respuesta sin protección.';
      setMensajes(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        emisor: 'hoid',
        texto: message
      }]);
    } finally {
      setCargando(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>HOID (SAGAZ) • COMPAÑERO DE LECTURA</Text>
          <Text style={styles.headerSub}>Respuestas sujetas a progreso verificado y control antiespoilers</Text>
        </View>
      </View>

      <FlatList
        data={mensajes}
        keyExtractor={m => m.id}
        contentContainerStyle={styles.chatList}
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.emisor === 'usuario' ? styles.userBubble : styles.hoidBubble]}>
            <Text style={styles.bubbleAuthor}>{item.emisor === 'usuario' ? 'TÚ' : 'HOID'}</Text>
            <Text style={styles.bubbleText}>{item.texto}</Text>
          </View>
        )}
      />

      {cargando && <ActivityIndicator color="#818cf8" style={{ marginVertical: 8 }} />}

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Pregúntale a Hoid..."
          placeholderTextColor="#64748b"
          value={input}
          onChangeText={setInput}
          editable={!cargando}
          onSubmitEditing={enviarMensaje}
          returnKeyType="send"
        />
        <TouchableOpacity style={styles.sendButton} onPress={enviarMensaje} disabled={cargando}>
          <Text style={styles.sendButtonText}>➔</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090d16' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#0f172a', borderBottomWidth: 1, borderColor: '#1e293b' },
  headerTitle: { color: '#f8fafc', fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  headerSub: { color: '#818cf8', fontSize: 10, marginTop: 4, flexShrink: 1 },
  chatList: { padding: 16, paddingBottom: 20 },
  bubble: { padding: 14, borderRadius: 14, marginBottom: 12, maxWidth: '85%' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#0284c7' },
  hoidBubble: { alignSelf: 'flex-start', backgroundColor: '#1e1b4b', borderWidth: 1, borderColor: '#4338ca' },
  bubbleAuthor: { fontSize: 9, fontWeight: '900', color: '#cbd5e1', marginBottom: 4 },
  bubbleText: { color: '#ffffff', fontSize: 13, lineHeight: 19 },
  inputContainer: { flexDirection: 'row', padding: 12, backgroundColor: '#0f172a', borderTopWidth: 1, borderColor: '#1e293b' },
  input: { flex: 1, backgroundColor: '#090d16', color: '#ffffff', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#334155', fontSize: 13 },
  sendButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#4f46e5', justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
  sendButtonText: { color: '#ffffff', fontSize: 18, fontWeight: 'bold' }
});

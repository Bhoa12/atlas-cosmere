import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

/**
 * Hoid's narrative chat is intentionally unavailable in the mobile client.
 *
 * The previous implementation accepted a client-owned provider key, called
 * OpenAI directly, trusted locally editable reading flags, and contained
 * hard-coded narrative answers. None of those paths can enforce spoiler
 * authorization. Re-enable this screen only after an authenticated server
 * gateway owns progress, evidence retrieval, claim review and atomic release.
 */
export const HoidScreen: React.FC = () => (
  <View style={styles.container}>
    <View style={styles.header}>
      <Text style={styles.title}>HOID · SAGAZ</Text>
      <Text style={styles.subtitle}>Asistente del Cosmere</Text>
    </View>

    <View style={styles.content}>
      <Text style={styles.greeting}>Saludos, viajero de mundos.</Text>
      <Text style={styles.message}>
        Estoy preparando mis historias. Por ahora, el chat narrativo permanece
        cerrado para proteger tu experiencia de lectura.
      </Text>
      <Text style={styles.detail}>
        Volveré cuando pueda comprobar tu progreso desde un servidor seguro y
        respaldar cada explicación con fuentes verificadas, libro y capítulo.
      </Text>
      <View style={styles.status}>
        <Text style={styles.statusText}>Protección antiespoilers activa</Text>
      </View>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090d16' },
  header: {
    padding: 20,
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderColor: '#1e293b'
  },
  title: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  subtitle: { color: '#818cf8', fontSize: 12, marginTop: 4 },
  content: { flex: 1, justifyContent: 'center', padding: 24 },
  greeting: {
    color: '#f8fafc',
    fontSize: 21,
    fontWeight: '700',
    marginBottom: 16
  },
  message: { color: '#e2e8f0', fontSize: 15, lineHeight: 23 },
  detail: { color: '#94a3b8', fontSize: 13, lineHeight: 20, marginTop: 14 },
  status: {
    alignSelf: 'flex-start',
    marginTop: 24,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#166534',
    backgroundColor: '#052e16'
  },
  statusText: { color: '#86efac', fontSize: 12, fontWeight: '700' }
});

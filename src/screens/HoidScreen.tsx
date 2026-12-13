import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

/**
 * Hoid remains intentionally unavailable until an authenticated server runtime
 * can authorize every source and chapter independently. Never call a model
 * provider directly from this mobile screen and never synthesize Cosmere facts.
 */
export const HoidScreen: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>HOID (SAGAZ)</Text>
        <Text style={styles.headerSub}>Compañero de lectura del Cosmere</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>Preparando una experiencia segura</Text>
          <Text style={styles.statusText}>
            Hoid todavía no está conectado al servidor de respuestas autenticado.
            Por ahora no puede responder preguntas sobre el Cosmere.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>¿Por qué está desactivado?</Text>
        <Text style={styles.bodyText}>
          Para protegerte de spoilers, el servidor tendrá que comprobar tu progreso
          por obra y capítulo, recuperar evidencias verificadas y revisar cada
          afirmación antes de publicar una respuesta.
        </Text>
        <Text style={styles.bodyText}>
          El progreso mostrado en el dispositivo no es una autorización narrativa.
          Tampoco se enviará una clave de proveedor desde esta aplicación.
        </Text>
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Tus lecturas no se han perdido. Esta pantalla volverá a habilitarse
            cuando exista un servidor real con autenticación, fuentes verificadas
            y publicación segura.
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#090d16' },
  header: {
    padding: 20,
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderColor: '#1e293b'
  },
  headerTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.5
  },
  headerSub: { color: '#a5b4fc', fontSize: 12, marginTop: 5 },
  content: { padding: 20 },
  statusCard: {
    padding: 18,
    borderRadius: 14,
    backgroundColor: '#172554',
    borderWidth: 1,
    borderColor: '#3730a3',
    marginBottom: 26
  },
  statusTitle: { color: '#e0e7ff', fontSize: 17, fontWeight: '800', marginBottom: 9 },
  statusText: { color: '#c7d2fe', fontSize: 14, lineHeight: 21 },
  sectionTitle: { color: '#f8fafc', fontSize: 15, fontWeight: '800', marginBottom: 10 },
  bodyText: { color: '#cbd5e1', fontSize: 14, lineHeight: 22, marginBottom: 13 },
  notice: {
    marginTop: 12,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#334155'
  },
  noticeText: { color: '#94a3b8', fontSize: 12, lineHeight: 19 }
});

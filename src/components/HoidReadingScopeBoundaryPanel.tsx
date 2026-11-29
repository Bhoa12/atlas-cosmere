import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { HoidAnswerScopeMode } from "../hoid/answerScopeSelection";
import { buildHoidReadingScopeBoundarySnapshot } from "../hoid/readingScopeBoundarySnapshot";

export const HoidReadingScopeBoundaryPanel: React.FC<{
  progressSnapshot: unknown;
  progressAvailable: boolean;
  answerScopeMode: HoidAnswerScopeMode;
  answerScopeBookIds: readonly string[];
}> = ({
  progressSnapshot,
  progressAvailable,
  answerScopeMode,
  answerScopeBookIds,
}) => {
  const result = useMemo(() => {
    if (!progressAvailable || answerScopeMode !== "cross-work") return null;
    return buildHoidReadingScopeBoundarySnapshot(progressSnapshot, {
      mode: "cross-work",
      bookIds: answerScopeBookIds,
    });
  }, [progressSnapshot, progressAvailable, answerScopeMode, answerScopeBookIds]);

  if (answerScopeMode !== "cross-work") return null;

  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>LÍMITES DE LECTURA DE LA COMPARACIÓN</Text>
      {result?.status !== "ready" ? (
        <Text style={styles.message}>
          No puedo verificar por separado el límite de cada obra seleccionada. La comparación narrativa seguirá bloqueada hasta validar el progreso de todas.
        </Text>
      ) : (
        <>
          {result.works.map(work => (
            <View key={work.bookId} style={styles.item}>
              <Text style={styles.title}>{work.title}</Text>
              <Text style={styles.meta}>
                {work.status === "completed"
                  ? "Obra marcada como terminada; límite de lectura: obra completa."
                  : "Capítulo actual " + work.currentChapter +
                    " · completado hasta " +
                    (work.completedThroughChapter ?? "ningún capítulo") + "."}
              </Text>
              <Text style={styles.meta}>
                {work.trackingCoverage === "verified-numeric-chapters"
                  ? "Estructura de capítulos verificada."
                  : "Solo se utiliza el prefijo de capítulos verificado."}
              </Text>
            </View>
          ))}
          <Text style={styles.note}>
            Cada obra conserva su propio límite. El capítulo abierto no cuenta como completado. Este panel describe el progreso y no concede acceso a evidencias ni sustituye la autorización narrativa.
          </Text>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    padding: 12,
    backgroundColor: "#111827",
    borderBottomWidth: 1,
    borderColor: "#334155",
    gap: 8,
  },
  heading: {
    color: "#e2e8f0",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  item: {
    padding: 9,
    borderRadius: 8,
    backgroundColor: "#17243a",
    gap: 3,
  },
  title: {
    color: "#f8fafc",
    fontSize: 13,
    fontWeight: "700",
  },
  meta: {
    color: "#cbd5e1",
    fontSize: 11,
    lineHeight: 16,
  },
  note: {
    color: "#94a3b8",
    fontSize: 10,
    lineHeight: 15,
  },
  message: {
    color: "#fbbf24",
    fontSize: 11,
    lineHeight: 16,
  },
});

import React, { useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import {
  buildHoidReadingCatalogueOverview,
  type HoidReadingCatalogueInProgressItem,
} from "../hoid/readingCatalogueOverview";

function coverageLabel(
  coverage: "verified-numeric-chapters" | "partial-before-ambiguous-chapter",
): string {
  return coverage === "verified-numeric-chapters"
    ? "Seguimiento de capítulos verificado"
    : "Seguimiento parcial verificado; hay un tramo que requiere una identificación más precisa";
}

function currentPositionLabel(item: HoidReadingCatalogueInProgressItem): string {
  const completed = item.currentPosition.completedThroughChapter === null
    ? "ningún capítulo"
    : "capítulo " + item.currentPosition.completedThroughChapter;

  if (item.currentPosition.kind === "exact-unit") {
    return "Unidad exacta en curso · entrada " + item.currentPosition.ordinal +
      " del índice · completado hasta " + completed;
  }
  return "Capítulo actual " + item.currentPosition.chapterNumber +
    " · completado hasta " + completed;
}

export const HoidReadingCataloguePanel: React.FC<{
  progressSnapshot: unknown;
  progressScope: unknown;
  progressAvailable: boolean;
}> = ({ progressSnapshot, progressScope, progressAvailable }) => {
  const [expanded, setExpanded] = useState(false);
  const overview = useMemo(
    () => progressAvailable
      ? buildHoidReadingCatalogueOverview(progressSnapshot, progressScope)
      : Object.freeze({ status: "unavailable" as const, reason: "invalid-progress" as const }),
    [progressSnapshot, progressScope, progressAvailable],
  );

  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>TU MAPA DE LECTURA</Text>
      {overview.status !== "ready" ? (
        <Text style={styles.message}>
          No puedo verificar tu mapa de lectura ahora. No mostraré posiciones aproximadas ni opciones basadas en un progreso desactualizado.
        </Text>
      ) : (
        <>
          <Text style={styles.summary}>
            {overview.totalWorkCount} obras catalogadas · {overview.counts.inProgress} en curso · {overview.counts.completed} terminadas.
          </Text>
          <Text style={styles.metric}>
            {overview.counts.trackableUnstarted} sin empezar con estructura de capítulos verificable para seguimiento · {overview.counts.trackingUnavailable} con estructura pendiente de verificación.
          </Text>
          <Text style={styles.note}>
            Las obras sin empezar con estructura verificada son opciones de exploración manual, no recomendaciones editoriales. La lista se ordena alfabéticamente; no establece un orden canónico ni conexiones entre libros. La estructura del índice no confirma que el EPUB esté importado o accesible ahora.
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel={expanded ? "Ocultar mapa detallado de lectura" : "Mostrar mapa detallado de lectura"}
            onPress={() => setExpanded(value => !value)}
            style={styles.toggle}
          >
            <Text style={styles.toggleText}>{expanded ? "Ocultar obras" : "Ver obras y estado de seguimiento"}</Text>
          </TouchableOpacity>
          {expanded ? (
            <View style={styles.details}>
              {overview.inProgress.length > 0 ? (
                <View style={styles.group}>
                  <Text style={styles.groupTitle}>EN CURSO · CONTINUAR</Text>
                  {overview.inProgress.map(item => (
                    <View key={item.workId} style={styles.item}>
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      <Text style={styles.itemMeta}>{currentPositionLabel(item)}</Text>
                      <Text style={styles.itemMeta}>{coverageLabel(item.trackingCoverage)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {overview.trackableUnstarted.length > 0 ? (
                <View style={styles.group}>
                  <Text style={styles.groupTitle}>SIN EMPEZAR · ESTRUCTURA VERIFICADA</Text>
                  {overview.trackableUnstarted.map(item => (
                    <View key={item.workId} style={styles.item}>
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      <Text style={styles.itemMeta}>{coverageLabel(item.trackingCoverage)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {overview.completed.length > 0 ? (
                <View style={styles.group}>
                  <Text style={styles.groupTitle}>TERMINADAS</Text>
                  {overview.completed.map(item => (
                    <View key={item.workId} style={styles.item}>
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      <Text style={styles.itemMeta}>Marcada como terminada en tu progreso.</Text>
                    </View>
                  ))}
                </View>
              ) : null}
              {overview.trackingUnavailable.length > 0 ? (
                <View style={styles.group}>
                  <Text style={styles.groupTitle}>SEGUIMIENTO NO DISPONIBLE</Text>
                  {overview.trackingUnavailable.map(item => (
                    <View key={item.workId} style={styles.item}>
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      <Text style={styles.itemMeta}>
                        La bibliografía identifica la obra, pero su estructura de capítulos no está verificada; Hoid no registrará una posición aproximada.
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    padding: 12,
    backgroundColor: "#111c2f",
    borderBottomWidth: 1,
    borderColor: "#243247",
  },
  heading: {
    color: "#e2e8f0",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  summary: {
    color: "#e2e8f0",
    fontSize: 13,
    fontWeight: "600",
  },
  metric: {
    color: "#cbd5e1",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },
  note: {
    color: "#94a3b8",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 7,
  },
  message: {
    color: "#fbbf24",
    fontSize: 12,
    lineHeight: 18,
  },
  toggle: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#1e293b",
  },
  toggleText: {
    color: "#c7d2fe",
    fontSize: 12,
    fontWeight: "700",
  },
  details: {
    marginTop: 10,
    gap: 12,
  },
  group: {
    gap: 7,
  },
  groupTitle: {
    color: "#a5b4fc",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  item: {
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderRadius: 8,
    backgroundColor: "#17243a",
    gap: 3,
  },
  itemTitle: {
    color: "#f8fafc",
    fontSize: 13,
    fontWeight: "700",
  },
  itemMeta: {
    color: "#cbd5e1",
    fontSize: 11,
    lineHeight: 16,
  },
});

package com.codewithmosh.plantclassifier.crops;

import java.util.*;
import static com.codewithmosh.plantclassifier.crops.CropContracts.*;

/** Grounded Spanish vocabulary. The model can prioritize these actions, never invent thresholds or treatments. */
final class CropAdvice {
    private CropAdvice() {}
    static String summary(Agronomy a) { return summaries(a).get("overview"); }

    static Map<String,String> summaries(Agronomy a) {
        String aptitude = switch(a.compatibility()) {
            case PRELIMINARY_COMPATIBLE -> "Las lecturas reales con referencia están dentro del óptimo documentado.";
            case PRELIMINARY_INCOMPATIBLE -> "Una lectura real queda fuera de los límites documentados. Conviene verificarla en campo.";
            case MARGINAL -> "Alguna lectura real queda fuera del óptimo, dentro de los límites absolutos.";
            case INSUFFICIENT_INFORMATION -> "Faltan datos fiables para evaluar la aptitud real.";
        };
        var options = new LinkedHashMap<String,String>();
        var comparisons = new ArrayList<String>();
        for (var variable : a.variables()) {
            String position = switch(variable.comparison()) {
                case WITHIN_OPTIMAL -> "dentro del óptimo";
                case OUTSIDE_OPTIMAL -> "fuera del óptimo";
                case OUTSIDE_ABSOLUTE -> "fuera de los límites absolutos";
                case NOT_COMPARABLE -> null;
            };
            if (position == null) continue;
            String fact = label(variable.variable()) + " queda " + position;
            comparisons.add(fact);
            options.put(variable.variable(), "Al comparar la lectura con la ficha de " + crop(a) + ", el valor de " + fact + ". " + aptitude);
        }
        options.put("overview", comparisons.isEmpty() ? aptitude
                : "Comparación con la ficha de " + crop(a) + ": " + String.join(", ", comparisons) + ". " + aptitude);
        return options;
    }
    private static String crop(Agronomy a) {
        return a.sources().isEmpty()?"el cultivo":a.sources().getFirst().title().replace("FAO ECOCROP — ","");
    }
    private static String label(String variable) { return "ph".equals(variable)?"pH del suelo":"temperatura"; }
    static List<String> allowed(Agronomy a) {
        var result=new ArrayList<String>();
        for(var v:a.variables()) {
            var r=v.documentedRange();
            if(r==null || v.comparison()==Comparison.NOT_COMPARABLE) continue;
            String action=v.quality()!=Quality.REAL
                    ?"Confirmar este valor con una medición real y calibrada antes de decidir el manejo."
                    :v.comparison()==Comparison.WITHIN_OPTIMAL
                    ?"Repetir el seguimiento para comprobar si esta condición se mantiene."
                    :"Repetir la medición y revisar esta diferencia con asesoría agronómica antes de intervenir.";
            String interval = v.comparison() == Comparison.OUTSIDE_ABSOLUTE
                    ? "frente a los límites absolutos de " + r.absoluteMin() + "–" + r.absoluteMax()
                    : "frente al óptimo de " + r.optimalMin() + "–" + r.optimalMax();
            result.add("Para " + crop(a) + ", revisar " + label(v.variable()) + " "
                    + interval + " " + r.unit() + " (" + r.sourceId() + "). " + action);
        }
        if(!result.isEmpty()) {
            result.add("Para "+crop(a)+", no se pueden recomendar ajustes de riego con estas referencias: faltan rangos comparables de humedad del aire y del suelo.");
            return List.copyOf(result);
        }
        result.add("Confirmar cultivar, etapa y condiciones locales con asesoría agronómica antes de tomar decisiones.");
        if(a.sources().isEmpty()) result.add("Incorporar una fuente agronómica verificable para el cultivo antes de evaluar su compatibilidad.");
        if(a.variables().stream().anyMatch(v->v.quality()!=Quality.REAL))
            result.add("Repetir la captura con sensores reales, calibrados y con procedencia documentada.");
        result.add("Registrar una serie temporal de temperatura; una captura aislada no caracteriza el clima del cultivo.");
        result.add("Obtener referencias y métodos comparables para humedad del aire y del suelo antes de recomendar riego.");
        return List.copyOf(result);
    }
    static Interpretation fallback(Agronomy a) { return new Interpretation("UNAVAILABLE",summary(a),allowed(a)); }
}

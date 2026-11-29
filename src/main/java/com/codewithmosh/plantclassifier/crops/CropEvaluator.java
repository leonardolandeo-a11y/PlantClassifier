package com.codewithmosh.plantclassifier.crops;

import org.springframework.stereotype.Component;
import java.util.*;
import static com.codewithmosh.plantclassifier.crops.CropContracts.*;

@Component
public class CropEvaluator {
    public Agronomy evaluate(Measurement m, Optional<CropCatalog.Entry> crop) {
        var refs=crop.map(CropCatalog.Entry::references).orElse(Map.of());
        var variables=List.of(
                variable("ph",m.ph(),"pH",quality(m,m.phSource(),"ph"),refs.get("ph")),
                variable("temperature",m.temperature(),"°C",quality(m,m.temperatureSource(),"temperature"),refs.get("temperature")),
                variable("humidity",m.humidity(),"% RH",quality(m,m.humiditySource(),"humidity"),null),
                variable("soilMoisture",m.soilMoisture(),"% relativo del sensor",m.soilMoisture()==null?Quality.MISSING:quality(m,m.soilMoistureSource(),"soilMoisture"),null));
        var comparable=variables.stream().filter(v->v.documentedRange()!=null && v.quality()==Quality.REAL).toList();
        Compatibility compatibility;
        if(comparable.stream().anyMatch(v->v.comparison()==Comparison.OUTSIDE_ABSOLUTE))
            compatibility=Compatibility.PRELIMINARY_INCOMPATIBLE;
        else if(crop.isEmpty() || comparable.size()!=refs.size() || comparable.isEmpty())
            compatibility=Compatibility.INSUFFICIENT_INFORMATION;
        else if(comparable.stream().anyMatch(v->v.comparison()==Comparison.OUTSIDE_OPTIMAL))
            compatibility=Compatibility.MARGINAL;
        else compatibility=Compatibility.PRELIMINARY_COMPATIBLE;
        var limitations=new ArrayList<>(List.of(
                "Evaluación preliminar limitada a las variables con referencias comparables; no determina aptitud integral ni rendimiento.",
                "Una lectura puntual de temperatura no representa el clima del ciclo del cultivo; faltan serie temporal, ubicación, cultivar y etapa.",
                "No hay referencias comparables para humedad relativa ni porcentaje del sensor de suelo; no se convierten lluvia ni humedad volumétrica.",
                "La procedencia declarada por el dispositivo no sustituye una verificación de calibración y representatividad en campo."));
        if(crop.isEmpty()) limitations.add("No existe conocimiento documentado local para este cultivo o su identidad no está resuelta.");
        if(variables.stream().anyMatch(v->v.quality()!=Quality.REAL))
            limitations.add("Hay mediciones simuladas, no calibradas, ausentes o de procedencia desconocida; no permiten concluir compatibilidad real.");
        return new Agronomy(CropCatalog.VERSION,compatibility,variables,null,List.copyOf(limitations),
                crop.map(CropCatalog.Entry::sources).orElse(List.of()));
    }
    private Quality quality(Measurement m,String source,String variable) {
        if("potentiometer".equals(source)) return Quality.UNCALIBRATED;
        if("software".equals(source)) return Quality.SIMULATED;
        if("soilMoisture".equals(variable) && "resistive-analog".equals(source))
            return "calibrated".equals(m.soilStatus())?Quality.REAL:Quality.UNCALIBRATED;
        // SensorDataService sets the aggregate simulated flag for ANY software/potentiometer
        // channel. Explicit per-channel provenance must not relabel a physical DHT11 as software.
        if(("ph".equals(variable) && "calibrated-ph-probe".equals(source))
                || (("temperature".equals(variable) || "humidity".equals(variable)) && "dht11".equals(source)))
            return Quality.REAL;
        return Boolean.TRUE.equals(m.simulated())?Quality.SIMULATED:Quality.UNKNOWN;
    }
    private VariableEvaluation variable(String key,Double value,String unit,Quality quality,Reference ref) {
        Comparison comparison=Comparison.NOT_COMPARABLE;
        if(value!=null && Double.isFinite(value) && ref!=null) {
            comparison=value<ref.absoluteMin() || value>ref.absoluteMax()?Comparison.OUTSIDE_ABSOLUTE:
                    value<ref.optimalMin() || value>ref.optimalMax()?Comparison.OUTSIDE_OPTIMAL:Comparison.WITHIN_OPTIMAL;
        }
        String state=value==null?"MISSING":ref==null?"NO_COMPARABLE_REFERENCE":comparison.name();
        String explanation=switch(comparison) {
            case WITHIN_OPTIMAL -> "Valor dentro del intervalo óptimo documentado.";
            case OUTSIDE_OPTIMAL -> "Valor fuera del óptimo, dentro de los límites absolutos.";
            case OUTSIDE_ABSOLUTE -> "Valor fuera de los límites absolutos documentados.";
            case NOT_COMPARABLE -> value==null?"Sin lectura disponible.":"Sin referencia comparable para esta magnitud.";
        };
        return new VariableEvaluation(key,value,unit,quality,ref,comparison,state,explanation);
    }
}

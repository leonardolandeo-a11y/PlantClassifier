package com.codewithmosh.plantclassifier.crops;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;

public final class CropContracts {
    private CropContracts() {}
    public static final String NAME_PATTERN = "[\\p{L}\\p{M}]+(?:[ '-][\\p{L}\\p{M}]+|\\.(?: )?[\\p{L}\\p{M}]+)*\\.?";
    public record AnalyzeRequest(
            @NotBlank @Size(min=2, max=100) @Pattern(regexp=NAME_PATTERN) String cropName,
            @NotNull @Positive Long measurementId) {}
    public enum Status { IDENTIFIED, NEEDS_CLARIFICATION, UNKNOWN }
    public record Identity(String commonName, String scientificName, String description) {}
    public record Suggestion(String commonName, String scientificName) {}
    public record Identification(Status status, Identity crop, List<Suggestion> suggestions) {}
    public record Measurement(long id, double ph, double temperature, double humidity,
                              Double soilMoisture, Instant capturedAt, Boolean simulated,
                              String phSource, String temperatureSource, String humiditySource,
                              String soilMoistureSource, String soilStatus) {}
    public enum Compatibility { PRELIMINARY_COMPATIBLE, PRELIMINARY_INCOMPATIBLE, MARGINAL, INSUFFICIENT_INFORMATION }
    public enum Quality { REAL, SIMULATED, UNCALIBRATED, UNKNOWN, MISSING }
    public enum Comparison { WITHIN_OPTIMAL, OUTSIDE_OPTIMAL, OUTSIDE_ABSOLUTE, NOT_COMPARABLE }
    public record Source(String id, String title, String url, String section, String accessedOn) {}
    public record Reference(double optimalMin, double optimalMax, double absoluteMin, double absoluteMax,
                            String unit, String scope, String sourceId) {}
    public record VariableEvaluation(String variable, Double measuredValue, String unit, Quality quality,
                                     Reference documentedRange, Comparison comparison, String state, String explanation) {}
    public record Interpretation(String status, String summary, List<String> recommendations) {}
    public record Agronomy(String catalogVersion, Compatibility compatibility, List<VariableEvaluation> variables,
                           Interpretation interpretation, List<String> limitations, List<Source> sources) {}
    public record Analysis(String requestedName, Measurement measurement, Identification identification,
                           String descriptionSource, Agronomy agronomy) {}
}

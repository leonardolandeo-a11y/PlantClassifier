package com.codewithmosh.plantclassifier.crops;

import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.DeserializationFeature;
import java.io.IOException;
import java.text.Normalizer;
import java.util.*;
import static com.codewithmosh.plantclassifier.crops.CropContracts.*;

@Component
public class CropCatalog {
    public static final String VERSION = "ecocrop-f13577f42376-2026-11-28";
    public record Entry(String commonName, String scientificName, List<String> aliases, String description,
                        Map<String,Reference> references, List<Source> sources) {
        public Identity identity() { return new Identity(commonName,scientificName,description); }
    }
    private final Map<String,List<Entry>> byName = new HashMap<>();
    public CropCatalog() throws IOException {
        try(var input=CropCatalog.class.getResourceAsStream("/crops/catalog.json")) {
            if(input==null) throw new IllegalStateException("Missing crop catalog");
            var entries=JsonMapper.builder().enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build()
                    .readValue(input,Entry[].class);
            for(var entry:entries) {
                validate(entry);
                var names=new ArrayList<>(entry.aliases()); names.add(entry.commonName()); names.add(entry.scientificName());
                for(String name:names) {
                    var candidates=byName.computeIfAbsent(normalize(name),ignored->new ArrayList<>());
                    if(!candidates.contains(entry)) candidates.add(entry);
                }
            }
        }
    }
    public Optional<Entry> find(String name) {
        var entries=byName.getOrDefault(normalize(name),List.of());
        return entries.size()==1?Optional.of(entries.getFirst()):Optional.empty();
    }
    public List<Suggestion> suggestions(String name) {
        var entries=byName.getOrDefault(normalize(name),List.of());
        return entries.size()>1?entries.stream().limit(5).map(e->new Suggestion(e.commonName(),e.scientificName())).toList():List.of();
    }
    private static String normalize(String name) {
        return Normalizer.normalize(name,Normalizer.Form.NFD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT).strip();
    }
    static void validate(Entry e) {
        if(e.commonName()==null || e.scientificName()==null || e.aliases()==null || e.description()==null
                || e.description().isBlank() || e.references()==null || e.sources()==null || e.sources().isEmpty())
            throw new IllegalStateException("Incomplete crop entry");
        var ids=new HashSet<String>();
        for(var s:e.sources()) {
            if(s.id()==null || !ids.add(s.id()) || s.title()==null || s.title().isBlank()
                    || s.url()==null || !s.url().startsWith("https://") || s.section()==null || s.section().isBlank())
                throw new IllegalStateException("Invalid catalog source");
            java.time.LocalDate.parse(s.accessedOn());
        }
        for(var field:e.references().entrySet()) {
            var r=field.getValue();
            String unit=switch(field.getKey()) { case "ph" -> "pH"; case "temperature" -> "°C";
                default -> throw new IllegalStateException("Unsupported reference magnitude"); };
            if(!ids.contains(r.sourceId()) || !unit.equals(r.unit()) || r.scope()==null || r.scope().isBlank()
                    || !Double.isFinite(r.absoluteMin()) || !Double.isFinite(r.absoluteMax())
                    || !Double.isFinite(r.optimalMin()) || !Double.isFinite(r.optimalMax())
                    || !(r.absoluteMin()<=r.optimalMin() && r.optimalMin()<=r.optimalMax() && r.optimalMax()<=r.absoluteMax()))
                throw new IllegalStateException("Invalid documented range");
        }
    }
}

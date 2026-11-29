package com.codewithmosh.plantclassifier.crops;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class OllamaConfiguration {
    @Bean("ollamaClient")
    RestClient client(@Value("${crops.ollama.url}") String url,
                      @Value("${crops.ollama.timeout}") Duration timeout) {
        var uri = URI.create(url);
        if (!"http".equals(uri.getScheme()) && !"https".equals(uri.getScheme())
                || uri.getHost()==null || uri.getUserInfo()!=null || uri.getQuery()!=null
                || uri.getFragment()!=null || !(uri.getPath().isEmpty() || uri.getPath().equals("/")))
            throw new IllegalArgumentException("Ollama URL must be an HTTP(S) origin");
        if (timeout.isNegative() || timeout.isZero() || timeout.compareTo(Duration.ofMinutes(2))>0)
            throw new IllegalArgumentException("Ollama timeout must be positive and at most two minutes");
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1).connectTimeout(timeout).followRedirects(HttpClient.Redirect.NEVER).build());
        factory.setReadTimeout(timeout);
        return RestClient.builder().baseUrl(url).requestFactory(factory).build();
    }
}

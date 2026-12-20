package edu.swu.backend.module.common;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice(basePackages = "edu.swu.backend.module")
public class ApiErrors {
    private static final Logger log = LoggerFactory.getLogger(ApiErrors.class);
    record Issue(String pointer, String message) {}

    private ProblemDetail problem(HttpStatus status, String code, String detail, List<Issue> issues) {
        var body = ProblemDetail.forStatusAndDetail(status, detail);
        body.setTitle(switch (status) {
            case BAD_REQUEST -> "输入校验失败";
            case NOT_FOUND -> "记录不存在";
            case CONFLICT -> "数据冲突";
            default -> "服务错误";
        });
        body.setProperty("code", code);
        if (!issues.isEmpty()) body.setProperty("errors", issues);
        return body;
    }

    @ExceptionHandler(ApiException.class)
    ProblemDetail business(ApiException ex) {
        return problem(ex.status, ex.code, ex.getMessage(), ex.pointer == null
                ? List.of() : List.of(new Issue(ex.pointer, ex.getMessage())));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail fields(MethodArgumentNotValidException ex) {
        var issues = ex.getFieldErrors().stream().map(error -> {
            String path = error.getField().replace('.', '/').replace("[", "/").replace("]", "");
            return new Issue("/" + path, error.getDefaultMessage());
        }).toList();
        return problem(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "请修正标出的字段。", issues);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
            HandlerMethodValidationException.class})
    ProblemDetail malformed() {
        return business(ApiException.invalid("", "请检查请求字段、数据类型、日期和路径参数。"));
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail unexpected(Exception ex) {
        log.error("请求处理失败", ex);
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "操作未完成，请稍后重试。", List.of());
    }
}

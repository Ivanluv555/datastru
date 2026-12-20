package edu.swu.backend.module.planning;

import static edu.swu.backend.module.planning.Planning.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class PlanningController {
    private final DraftService drafts;
    private final CalculationService calculations;

    PlanningController(DraftService drafts, CalculationService calculations) {
        this.drafts = drafts;
        this.calculations = calculations;
    }

    @GetMapping("/planning-input")
    public Draft getPlanningInput() { return drafts.read(); }

    @PutMapping("/planning-input")
    public Draft replacePlanningInput(@Valid @RequestBody Draft draft) { return drafts.replace(draft); }

    @PostMapping("/plans/calculate")
    public Result calculatePlan(@Valid @RequestBody Snapshot snapshot) { return calculations.calculate(snapshot); }
}

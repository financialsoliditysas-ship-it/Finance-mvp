import { describe, expect, it } from 'vitest';
import { addMovement, goalProgress, starter } from './finance';

describe('avance de meta', () => {
  it('sube al apartar, baja al devolver y conserva el avance al pagar desde la meta', () => {
    const goal = { id: 'ropa', name: 'Ropa', target: 200000 };
    let data = { ...starter, goals: [goal] };
    expect(goalProgress(data, goal)).toBe(0);
    data = addMovement(data, { kind: 'income', amount: 300000 });
    data = addMovement(data, { kind: 'reserve', goalId: goal.id, amount: 120000 });
    expect(goalProgress(data, goal)).toBe(60);
    data = addMovement(data, { kind: 'return', goalId: goal.id, amount: 20000 });
    expect(goalProgress(data, goal)).toBe(50);
    data = addMovement(data, { kind: 'expense', goalId: goal.id, amount: 80000 });
    expect(goalProgress(data, goal)).toBe(50);
  });
});

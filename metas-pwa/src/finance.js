export const starter = { goals: [], movements: [], categories: ['Alimentación','Transporte','Hogar','Salud','Ropa','Educación','Otros'], primaryGoalId: null };
export const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
export function balances(data) {
  const income = data.movements.filter(m => m.kind === 'income').reduce((n,m) => n+m.amount,0);
  const expenses = data.movements.filter(m => m.kind === 'expense').reduce((n,m) => n+m.amount,0);
  const reserve = data.movements.filter(m => m.kind === 'reserve').reduce((n,m) => n+m.amount,0);
  const returnAmount = data.movements.filter(m => m.kind === 'return').reduce((n,m) => n+m.amount,0);
  const fromAvailable = data.movements.filter(m => m.kind === 'expense' && !m.goalId).reduce((n,m) => n+m.amount,0);
  const fromGoals = data.movements.filter(m => m.kind === 'expense' && m.goalId).reduce((n,m) => n+m.amount,0);
  return { income, expenses, reserved: reserve-returnAmount-fromGoals, available: income-reserve+returnAmount-fromAvailable };
}
export function goalBalance(data, goalId) {
  const moves=data.movements.filter(m=>m.goalId===goalId);
  return { reserved:moves.reduce((n,m)=>n+(m.kind==='reserve'?m.amount:m.kind==='return'||m.kind==='expense'?-m.amount:0),0), spent:moves.filter(m=>m.kind==='expense').reduce((n,m)=>n+m.amount,0) };
}
export function goalProgress(data, goal) {
  if (!goal || !Number.isFinite(goal.target) || goal.target<=0) return 0;
  const {reserved,spent}=goalBalance(data,goal.id);
  return Math.max(0,Math.round(100*(reserved+spent)/goal.target));
}
export function validate(data, movement, editingId=null) {
  if (!Number.isFinite(movement.amount) || movement.amount<=0) return 'El monto debe ser mayor que cero.';
  if (['reserve','return'].includes(movement.kind) && !movement.goalId) return 'Selecciona una meta.';
  const next={...data,movements:data.movements.filter(m=>m.id!==editingId)};
  if (movement.goalId && !data.goals.some(g=>g.id===movement.goalId)) return 'Selecciona una meta válida.';
  if (movement.kind==='reserve' && movement.amount>balances(next).available) return 'No hay suficiente dinero disponible.';
  if ((movement.kind==='return'||movement.kind==='expense') && movement.goalId && movement.amount>goalBalance(next,movement.goalId).reserved) return 'La meta no tiene suficiente dinero reservado.';
  if (movement.kind==='expense' && !movement.goalId && movement.amount>balances(next).available) return 'No hay suficiente dinero disponible.';
  return null;
}
export function addMovement(data,movement,editingId=null) {
  if (editingId && !data.movements.some(m=>m.id===editingId)) throw new Error('No se encontró el movimiento.');
  const error=validate(data,movement,editingId); if(error) throw new Error(error);
  const result={...data,movements: editingId?data.movements.map(m=>m.id===editingId?{...m,...movement,id:editingId}:m):[{...movement,id:uid()},...data.movements]};
  if (balances(result).available<0 || result.goals.some(g=>goalBalance(result,g.id).reserved<0)) throw new Error('Este cambio dejaría un saldo negativo. Ajusta primero los movimientos relacionados.');
  return result;
}
export function deleteMovement(data,id) {
  const result={...data,movements:data.movements.filter(m=>m.id!==id)};
  if (balances(result).available<0 || result.goals.some(g=>goalBalance(result,g.id).reserved<0)) throw new Error('Eliminarlo dejaría un saldo negativo. Ajusta primero los movimientos relacionados.');
  return result;
}
export function monthTotals(data,month) {
  const moves=data.movements.filter(m=>m.date?.startsWith(month));
  const byCategory={}; for(const m of moves) if(m.kind==='expense') byCategory[m.category]=(byCategory[m.category]||0)+m.amount;
  return { entries:moves.filter(m=>m.kind==='income').reduce((n,m)=>n+m.amount,0), expenses:moves.filter(m=>m.kind==='expense').reduce((n,m)=>n+m.amount,0), reserved:balances(data).reserved, available:balances(data).available, byCategory, moves };
}

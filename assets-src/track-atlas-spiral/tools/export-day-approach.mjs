import { writeFileSync } from 'node:fs';
import { spiralDayApproachPlan, spiralSceneryPlan } from '../../../src/spiral-scenery-plan.ts';
const plan = spiralSceneryPlan();
const stock = plan.filter(p=>p.node==="station").slice(-2);
const day = spiralDayApproachPlan(plan).filter(p=>p.node==="station").slice(-2);
const slots = [28,29];
if (!process.argv[2]) throw new Error('Expected an output JSON path');
const rows = slots.map((id, index) => {
  if (stock[index]?.node !== 'station' || day[index]?.node !== 'station' || stock[index] === day[index]) throw new Error('Source station outlet changed');
  return { id, stock: stock[index], daylight: day[index] };
});
writeFileSync(process.argv[2], JSON.stringify(rows, null, 2)+'\n');

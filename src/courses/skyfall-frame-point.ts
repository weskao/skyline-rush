import {Vector3} from 'three';
import type {SkyfallFrame} from './skyfall-archipelago.ts';

export const skyfallFramePoint = (f: SkyfallFrame, lateral = 0, height = 0) => new Vector3(
  f.point.x + f.right[0] * lateral + f.up[0] * height,
  f.point.y + f.right[1] * lateral + f.up[1] * height,
  f.point.z + f.right[2] * lateral + f.up[2] * height,
);

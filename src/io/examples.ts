import { NeoCadeDocumentSchema, type NeoCadeDocument } from '../model/schema';
import directStartRaw from '../../tests/circuits/fixtures/01-direct-start.neocade.json';
import reversingRaw from '../../tests/circuits/fixtures/02-reversing-starter.neocade.json';
import starDeltaRaw from '../../tests/circuits/fixtures/03-star-delta.neocade.json';

export interface ExampleCircuitMeta {
  readonly id: 'direct-start' | 'reversing-starter' | 'star-delta';
  readonly titleKey: 'examples.directStart.title' | 'examples.reversing.title' | 'examples.starDelta.title';
  readonly descriptionKey:
    | 'examples.directStart.description'
    | 'examples.reversing.description'
    | 'examples.starDelta.description';
  readonly controlsHintKey:
    | 'examples.directStart.hint'
    | 'examples.reversing.hint'
    | 'examples.starDelta.hint';
  readonly document: NeoCadeDocument;
}

export const EXAMPLE_CIRCUITS: readonly ExampleCircuitMeta[] = [
  {
    id: 'direct-start',
    titleKey: 'examples.directStart.title',
    descriptionKey: 'examples.directStart.description',
    controlsHintKey: 'examples.directStart.hint',
    document: NeoCadeDocumentSchema.parse(directStartRaw),
  },
  {
    id: 'reversing-starter',
    titleKey: 'examples.reversing.title',
    descriptionKey: 'examples.reversing.description',
    controlsHintKey: 'examples.reversing.hint',
    document: NeoCadeDocumentSchema.parse(reversingRaw),
  },
  {
    id: 'star-delta',
    titleKey: 'examples.starDelta.title',
    descriptionKey: 'examples.starDelta.description',
    controlsHintKey: 'examples.starDelta.hint',
    document: NeoCadeDocumentSchema.parse(starDeltaRaw),
  },
];

export function getExampleCircuitById(
  id: ExampleCircuitMeta['id']
): ExampleCircuitMeta | undefined {
  return EXAMPLE_CIRCUITS.find((ex) => ex.id === id);
}

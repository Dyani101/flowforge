import { describe, expect, it } from 'vitest';
import { validateWorkflow } from './graph';
import { DeterministicWorkflowEngine } from './workflow-engine';
import { WorkflowDefinition } from './types';

const workflow: WorkflowDefinition = {
  id: 'golden',
  name: 'Golden workflow',
  version: 1,
  nodes: [
    { id: 'input', type: 'manual-input', label: 'Input', description: '', x: 0, y: 0, config: {}, inputs: [], outputs: ['value'] },
    { id: 'transform', type: 'transform', label: 'Transform', description: '', x: 100, y: 0, config: {}, inputs: ['value'], outputs: ['transformed'] },
    { id: 'result', type: 'result', label: 'Result', description: '', x: 200, y: 0, config: {}, inputs: ['transformed'], outputs: [] },
  ],
  edges: [
    { id: '1', from: 'input', to: 'transform' },
    { id: '2', from: 'transform', to: 'result' },
  ],
};

describe('DeterministicWorkflowEngine', () => {
  it('detects cycles with useful explanations', () => {
    const cyclic: WorkflowDefinition = {
      ...workflow,
      nodes: workflow.nodes,
      edges: [
        { id: 'a', from: 'input', to: 'transform' },
        { id: 'b', from: 'transform', to: 'input' },
      ],
    };
    expect(validateWorkflow(cyclic)[0].message).toContain('Cycle detected');
  });

  it('produces deterministic execution traces', () => {
    const engine = new DeterministicWorkflowEngine();
    const first = engine.execute(workflow, 42);
    const second = engine.execute(workflow, 42);
    expect(first.nodes).toEqual(second.nodes);
    expect(first.events).toEqual(second.events);
  });

  it('executes dependencies in stable order', () => {
    const engine = new DeterministicWorkflowEngine();
    const result = engine.execute(workflow, 42);
    expect(result.status).toBe('completed');
    expect(result.events.filter((event) => event.type === 'completed').map((event) => event.nodeId))
      .toEqual(['input', 'transform', 'result']);
  });
});

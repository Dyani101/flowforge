import { validateWorkflow } from './graph';
import { ExecutionEvent, ExecutionResult, NodeExecution, WorkflowDefinition } from './types';

export class DeterministicWorkflowEngine {
  execute(workflow: WorkflowDefinition, seed = 7319): ExecutionResult {
    const validation = validateWorkflow(workflow);
    if (validation.length) {
      const nodes: Record<string, NodeExecution> = Object.fromEntries(
        workflow.nodes.map((node) => [node.id, { status: 'failed', error: validation[0].message, attempt: 0 }]),
      );
      return {
        id: `run-${seed}-${workflow.version}`,
        workflowId: workflow.id,
        seed,
        status: 'failed',
        tick: 0,
        nodes,
        events: [{
          id: 'event-0',
          nodeId: validation[0].nodeId ?? 'workflow',
          type: 'failed',
          tick: 0,
          message: validation[0].message,
        }],
      };
    }

    const incoming = new Map(workflow.nodes.map((node) => [node.id, [] as string[]]));
    for (const edge of workflow.edges) incoming.get(edge.to)?.push(edge.from);
    const nodeMap = new Map(workflow.nodes.map((node) => [node.id, node]));
    const nodes: Record<string, NodeExecution> = Object.fromEntries(
      workflow.nodes.map((node) => [node.id, { status: 'pending', attempt: 0 }]),
    );
    const events: ExecutionEvent[] = [];
    let tick = 0;

    const readiness = workflow.nodes.filter((node) =>
      (incoming.get(node.id)?.length ?? 0) === 0,
    );
    let failed = false;
    let cancelled = false;

    for (const node of readiness) nodes[node.id].status = 'ready';

    const processed = new Set<string>();
    while (processed.size < workflow.nodes.length) {
      const ready = workflow.nodes.filter((node) =>
        !processed.has(node.id) &&
        (incoming.get(node.id) ?? []).every((parent) => processed.has(parent)) &&
        (incoming.get(node.id)?.length ?? 0) > 0
          ? nodes[node.id].status !== 'cancelled'
          : true,
      );

      const candidates = ready.filter((node) => {
        if (nodes[node.id].status === 'running' || nodes[node.id].status === 'completed') return false;
        return (incoming.get(node.id) ?? []).every((parent) => processed.has(parent));
      });

      if (!candidates.length) break;

      for (const node of candidates) {
        const parents = incoming.get(node.id) ?? [];
        const parentFailed = parents.some((parent) => nodes[parent].status === 'failed');
        if (failed && node.type !== 'result') {
          nodes[node.id].status = 'skipped';
          events.push({ id: `event-${events.length}`, nodeId: node.id, type: 'skipped', tick, message: 'Skipped after dependency failure' });
          processed.add(node.id);
          continue;
        }
        if (parentFailed) {
          nodes[node.id].status = 'skipped';
          events.push({ id: `event-${events.length}`, nodeId: node.id, type: 'skipped', tick, message: 'Skipped because an upstream node failed' });
          processed.add(node.id);
          continue;
        }

        const attempt = (nodes[node.id].attempt ?? 0) + 1;
        nodes[node.id] = { ...nodes[node.id], status: 'running', attempt, startedAt: tick };
        events.push({ id: `event-${events.length}`, nodeId: node.id, type: 'started', tick, message: `${node.label} started` });

        const shouldFail = node.config['failure'] === true &&
          ((seed + node.id.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)) % 10) < 3;
        if (shouldFail) {
          nodes[node.id] = { ...nodes[node.id], status: 'failed', error: 'Simulated task failure', completedAt: tick };
          events.push({ id: `event-${events.length}`, nodeId: node.id, type: 'failed', tick, message: 'Simulated task failure' });
          failed = true;
        } else {
          nodes[node.id] = {
            ...nodes[node.id],
            status: 'completed',
            completedAt: tick,
            output: this.executeNode(node, nodes, parents, seed),
          };
          events.push({ id: `event-${events.length}`, nodeId: node.id, type: 'completed', tick, message: `${node.label} completed` });
        }
        processed.add(node.id);
        tick += 1;
      }
    }

    return {
      id: `run-${seed}-${workflow.version}`,
      workflowId: workflow.id,
      seed,
      status: cancelled ? 'cancelled' : failed ? 'failed' : 'completed',
      tick,
      nodes,
      events,
      output: nodes[workflow.nodes.find((node) => node.type === 'result')?.id ?? '']?.output,
    };
  }

  private executeNode(
    node: WorkflowDefinition['nodes'][number],
    nodes: Record<string, NodeExecution>,
    parents: string[],
    seed: number,
  ): unknown {
    if (node.type === 'manual-input') return { orderCount: 284, region: 'West', priority: 'standard' };
    if (node.type === 'filter') return { accepted: 247, rejected: 37 };
    if (node.type === 'transform') return { normalized: true, records: 284 };
    if (node.type === 'conditional') return { branch: 'Premium' };
    if (node.type === 'parallel') return { branches: 2, mode: 'parallel' };
    if (node.type === 'merge') return { merged: 247 };
    if (node.type === 'delay') return { waitTicks: Number(node.config['ticks'] ?? 4) };
    if (node.type === 'result') {
      const upstream = parents.map((id) => nodes[id].output).filter(Boolean);
      return { status: 'fulfilled', value: upstream.at(-1) ?? { accepted: 247 }, seed };
    }
    return true;
  }
}

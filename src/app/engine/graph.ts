import { ExecutionEvent, ExecutionResult, NodeExecution, WorkflowDefinition } from './types';

export interface ValidationIssue {
  nodeId?: string;
  message: string;
}

export function validateWorkflow(workflow: WorkflowDefinition): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const ids = new Set(workflow.nodes.map((node) => node.id));
  const adjacency = new Map(workflow.nodes.map((node) => [node.id, [] as string[]]));
  const indegree = new Map(workflow.nodes.map((node) => [node.id, 0]));

  for (const edge of workflow.edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) {
      issues.push({ message: `Edge ${edge.id} references a missing node.` });
      continue;
    }
    adjacency.get(edge.from)?.push(edge.to);
    indegree.set(edge.to, (indegree.get(edge.to) ?? 0) + 1);
  }

  const queue = [...workflow.nodes.filter((node) => indegree.get(node.id) === 0).map((node) => node.id)];
  const visitOrder: string[] = [];
  for (let index = 0; index < queue.length; index += 1) {
    const nodeId = queue[index];
    visitOrder.push(nodeId);
    for (const nextId of adjacency.get(nodeId) ?? []) {
      const nextDegree = (indegree.get(nextId) ?? 1) - 1;
      indegree.set(nextId, nextDegree);
      if (nextDegree === 0) queue.push(nextId);
    }
  }

  if (visitOrder.length !== workflow.nodes.length) {
    const cyclic = workflow.nodes.filter((node) => !visitOrder.includes(node.id));
    issues.push({
      nodeId: cyclic[0]?.id,
      message: `Cycle detected: ${cyclic.map((node) => node.label).join(', ')}.`,
    });
  }

  return issues;
}

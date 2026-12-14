export type NodeType =
  | 'manual-input'
  | 'transform'
  | 'filter'
  | 'conditional'
  | 'parallel'
  | 'merge'
  | 'delay'
  | 'result';

export type NodeStatus = 'pending' | 'ready' | 'running' | 'completed' | 'failed' | 'skipped' | 'cancelled';

export interface WorkflowNode {
  id: string;
  type: NodeType;
  label: string;
  description: string;
  x: number;
  y: number;
  config: Record<string, unknown>;
  inputs: string[];
  outputs: string[];
}

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  version: number;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface ExecutionEvent {
  id: string;
  nodeId: string;
  type: 'started' | 'completed' | 'failed' | 'skipped' | 'cancelled';
  tick: number;
  message: string;
  data?: unknown;
}

export interface NodeExecution {
  status: NodeStatus;
  output?: unknown;
  error?: string;
  startedAt?: number;
  completedAt?: number;
  attempt: number;
}

export interface ExecutionResult {
  id: string;
  workflowId: string;
  seed: number;
  status: 'completed' | 'failed' | 'cancelled';
  tick: number;
  nodes: Record<string, NodeExecution>;
  events: ExecutionEvent[];
  output?: unknown;
}

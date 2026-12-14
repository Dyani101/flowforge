import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DeterministicWorkflowEngine } from './engine/workflow-engine';
import { ExecutionResult, WorkflowDefinition, WorkflowNode } from './engine/types';

@Component({
  imports: [CommonModule],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly engine = new DeterministicWorkflowEngine();
  protected readonly selectedNodeId = signal('validate');
  protected readonly runResult = signal<ExecutionResult | null>(null);
  protected readonly isRunning = signal(false);
  protected readonly activeView = signal<'canvas' | 'runs' | 'compare' | 'library'>('canvas');
  protected readonly zoom = signal(90);

  protected readonly workflow: WorkflowDefinition = {
    id: 'wf-order-01',
    name: 'Order Processing',
    version: 3,
    nodes: [
      { id: 'orders', type: 'manual-input', label: 'New orders', description: '24 events / minute', x: 86, y: 150, config: {}, inputs: [], outputs: ['orders'] },
      { id: 'normalize', type: 'transform', label: 'Normalize data', description: 'Map order fields', x: 326, y: 150, config: {}, inputs: ['orders'], outputs: ['normalized'] },
      { id: 'validate', type: 'conditional', label: 'Validate order', description: 'Stock + payment', x: 566, y: 150, config: {}, inputs: ['normalized'], outputs: ['valid', 'invalid'] },
      { id: 'priority', type: 'parallel', label: 'Priority routing', description: 'Split by priority', x: 806, y: 72, config: {}, inputs: ['valid'], outputs: ['fast', 'standard'] },
      { id: 'inventory', type: 'filter', label: 'Check inventory', description: 'Filter available items', x: 806, y: 244, config: {}, inputs: ['valid'], outputs: ['inventory'] },
      { id: 'merge', type: 'merge', label: 'Merge results', description: 'Combine branches', x: 1046, y: 150, config: {}, inputs: ['fast', 'inventory'], outputs: ['merged'] },
      { id: 'fulfill', type: 'delay', label: 'Prepare shipment', description: 'Simulated 4 tick delay', x: 1286, y: 150, config: { ticks: 4 }, inputs: ['merged'], outputs: ['shipment'] },
      { id: 'done', type: 'result', label: 'Order complete', description: 'Publish outcome', x: 1526, y: 150, config: {}, inputs: ['shipment'], outputs: [] },
    ],
    edges: [
      { id: 'e1', from: 'orders', to: 'normalize' },
      { id: 'e2', from: 'normalize', to: 'validate' },
      { id: 'e3', from: 'validate', to: 'priority', label: 'valid' },
      { id: 'e4', from: 'validate', to: 'inventory', label: 'valid' },
      { id: 'e5', from: 'priority', to: 'merge' },
      { id: 'e6', from: 'inventory', to: 'merge' },
      { id: 'e7', from: 'merge', to: 'fulfill' },
      { id: 'e8', from: 'fulfill', to: 'done' },
    ],
  };

  protected readonly selectedNode = computed(() =>
    this.workflow.nodes.find((node) => node.id === this.selectedNodeId()) ?? this.workflow.nodes[0],
  );

  protected readonly completedCount = computed(() =>
    this.runResult()
      ? Object.values(this.runResult()!.nodes).filter((node) => node.status === 'completed').length
      : 0,
  );

  protected selectNode(node: WorkflowNode): void {
    this.selectedNodeId.set(node.id);
  }

  protected runWorkflow(): void {
    this.isRunning.set(true);
    this.runResult.set(null);
    window.setTimeout(() => {
      this.runResult.set(this.engine.execute(this.workflow, 7319));
      this.isRunning.set(false);
    }, 650);
  }

  protected stopWorkflow(): void {
    this.isRunning.set(false);
  }

  protected resetRun(): void {
    this.runResult.set(null);
  }

  protected setView(view: 'canvas' | 'runs' | 'compare' | 'library'): void {
    this.activeView.set(view);
  }

  protected changeZoom(delta: number): void {
    this.zoom.set(Math.min(130, Math.max(60, this.zoom() + delta)));
  }

  protected nodePosition(nodeId: string): { x: number; y: number } {
    const node = this.workflow.nodes.find((item) => item.id === nodeId);
    return node ? { x: node.x, y: node.y } : { x: 0, y: 0 };
  }

  protected edgeWidth(fromId: string, toId: string): number {
    const from = this.nodePosition(fromId);
    const to = this.nodePosition(toId);
    return Math.max(40, Math.abs(to.x - from.x - 146));
  }

  protected edgeHeight(fromId: string, toId: string): number {
    const from = this.nodePosition(fromId);
    const to = this.nodePosition(toId);
    return Math.max(32, Math.abs(to.y - from.y) + 24);
  }

  protected edgePath(fromId: string, toId: string): string {
    const from = this.nodePosition(fromId);
    const to = this.nodePosition(toId);
    const width = this.edgeWidth(fromId, toId);
    const height = this.edgeHeight(fromId, toId);
    const toLeft = to.x < from.x;
    if (toLeft) {
      return `M ${width} 12 C ${width * 0.6} 12, ${width * 0.4} ${height - 12}, 0 ${height - 12}`;
    }
    if (Math.abs(to.y - from.y) > 130) {
      const mid = width / 2;
      return `M 0 ${height / 2} C ${mid} ${height / 2}, ${mid} ${height - 12}, ${width} ${height - 12}`;
    }
    return `M 0 ${height / 2} C ${width * 0.45} ${height / 2}, ${width * 0.55} ${height / 2}, ${width} ${height / 2}`;
  }

  protected nodeStatus(nodeId: string): string {
    if (this.isRunning()) {
      const index = this.workflow.nodes.findIndex((node) => node.id === nodeId);
      if (index < 2) return 'running';
      return 'pending';
    }
    return this.runResult()?.nodes[nodeId]?.status ?? 'pending';
  }

  protected statusLabel(nodeId: string): string {
    const status = this.nodeStatus(nodeId);
    if (status === 'pending') return 'Ready';
    return status[0] ? status[0].toUpperCase() + status.slice(1) : status;
  }

  protected nodeIcon(type: WorkflowNode['type']): string {
    const icons: Record<WorkflowNode['type'], string> = {
      'manual-input': 'input',
      transform: 'transform',
      filter: 'filter',
      conditional: 'branch',
      parallel: 'parallel',
      merge: 'merge',
      delay: 'clock',
      result: 'output',
    };
    return icons[type];
  }
}

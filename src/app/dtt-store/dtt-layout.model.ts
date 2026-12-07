export type NodeType = 'row' | 'column' | 'widget';

export interface LayoutNodeJson {
  id?: string;
  type: NodeType;
  props?: Record<string, unknown>;
  widgets?: LayoutNodeJson[];
}

export interface FlatNode {
  id: string;
  type: NodeType;
  parentId: string | null;
  props: Record<string, unknown>;
  childIds: string[];
}

export interface NodeChangeEvent {
  action: 'add' | 'delete' | 'update' | 'move' | 'restore';
  nodeId: string;
  parentId: string | null;
}

export interface UnityDocFile {
  path: string;       // Ruta relativa tipo Assets/_Project/Scripts/...
  title: string;
  language: 'csharp' | 'markdown' | 'mermaid';
  description: string;
  code: string;
}

export interface UnityPhase {
  id: number;
  name: string;
  summary: string;
  notes: string[];
  files: UnityDocFile[];
}

# Sidebar hierárquica estilo Microsoft To Do — plano

**Meta:** contextos viram sub-itens de "Próximas ações"; projetos viram sub-itens de "Projetos"; grupos recolhíveis; sem mudar o banco.
**Arquivo:** `src/components/GtdWorkspace.tsx` (único).
**Spec:** aprovado na conversa de 2026-12-17.

1. Estado: `activeProjectId`, `expanded` (persistido em localStorage `gtd-sidebar-expanded`), `collapsedGroups`.
2. `scopedItems` filtra por `project_id` quando há projeto ativo; captura rápida grava `project_id`.
3. Sidebar: remover bloco de chips "Contextos"; listas de sistema em ordem com chevron em `next-actions` (filhos = contextos + "Novo contexto") e `projects` (filhos = itens `is_project`); seção "Minhas listas" só para listas customizadas.
4. Visão de Próximas ações agrupada por contexto, grupos recolhíveis, "Sem contexto" ao final.
5. Verificação: `npx tsc --noEmit` e `npm run build`.

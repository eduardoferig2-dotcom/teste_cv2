// Nome da pessoa fictícia do conteúdo de exemplo (conteudo/conteudo.json). Enquanto o perfil tiver esse nome,
// o painel mostra os primeiros passos.
export const EXAMPLE_NAME = "Brian Exemplo";

export const isExampleContent = (profileName: string) => profileName.trim() === EXAMPLE_NAME;

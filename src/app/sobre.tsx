import { isDemo } from '../data';
import { Card, Notice, Screen, T } from '../ui/components';

// Rascunho: trocar pelo texto aprovado na revisão jurídica, antes do lançamento
export default function About() {
  return (
    <Screen>
      <Notice>Versão de teste. Os termos de uso e a política de privacidade completos serão publicados antes do lançamento.</Notice>
      <Card>
        <T variant="strong" role="heading" aria-level={2}>Seus dados</T>
        <T>
          Guardamos data de nascimento, sexo, altura, atividade física, objetivo, peso e o que você registra no diário. Usamos
          esses dados só para calcular sua meta e mostrar seu progresso.
        </T>
        <T>
          {isDemo
            ? 'No modo demonstração, tudo fica neste aparelho e nada é enviado pela internet.'
            : 'Seu e-mail serve para entrar na conta. Cada pessoa só tem acesso aos próprios registros.'}
        </T>
        <T>
          Se você tem um personal no nosso app de treinos, ele vê seu nome e sua meta de calorias para montar uma sugestão de
          alimentação. Ele não vê seu diário nem seu peso.
        </T>
        <T>Para apagar tudo, use "Excluir meus dados" na tela Conta.{isDemo ? '' : ' Seu login continua existindo, porque também vale para outro app nosso.'}</T>
      </Card>
      <Card>
        <T variant="strong" role="heading" aria-level={2}>Saúde</T>
        <T>
          A meta é uma estimativa e não substitui orientação de médico ou nutricionista. Ela não serve para quem está grávida,
          amamentando ou tem uma condição de saúde que afeta a alimentação.
        </T>
      </Card>
      <Card>
        <T variant="strong" role="heading" aria-level={2}>Fontes dos alimentos</T>
        <T>Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição, NEPA/Unicamp. Transcrição: brolesi/taco, licença MIT, © 2026 Fabio Fogliarini Brolesi.</T>
        <T>USDA FoodData Central, SR Legacy: leites, macarrão cozido e tilápia.</T>
        <T>Medidas caseiras: Pesquisa de Orçamentos Familiares 2008-2009, IBGE.</T>
        <T tone="text-muted">São valores médios. O produto que você comeu pode ser um pouco diferente.</T>
      </Card>
    </Screen>
  );
}

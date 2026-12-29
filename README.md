# IF-APP: diário alimentar

Site, Android e iPhone para registrar refeições, acompanhar calorias e macros e ver a evolução do peso. Em fase inicial: já dá para criar e mudar a meta, buscar ou criar alimentos, registrar refeições, acompanhar o peso e excluir a conta.

```
npm install
npm run web
```

Sem as variáveis de `.env.example`, o app roda em modo demonstração: não pede conta e guarda os dados só no aparelho.

`npm test` roda os testes, inclusive os do banco.
- [Mapa do produto](replica/recon.md)
- [Arquitetura](replica/architecture.md)
- [Banco de dados](supabase/migrations)
- [Dados de alimentos](dados/LEIA-ME.md)
- [Cores](replica/design/tokens.json)

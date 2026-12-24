# Finanças

> Antes chamado **Piphin Finanças**. Os arquivos, pastas e dados continuam com o nome antigo.

Finanças pessoais e da empresa em **carteiras** separadas, tudo guardado só no PC (com senha, se quiser). Módulo da [Central](https://github.com/Ruiso-Outside/ArasakaCentral) (cerca de 130 KB).

## Carteiras

Cada carteira (por exemplo "Pessoal" e "Minha Loja (MEI)") tem:
- contas: corrente, poupança, dinheiro, cartões e investimentos;
- categorias próprias, já prontas para o dia a dia ou para empresa;
- lançamentos, orçamentos, metas, clientes e fornecedores.

A tela **Todas as carteiras** mostra o patrimônio somado. O botão **Pró-labore** tira dinheiro da empresa do jeito certo: despesa na empresa e salário na pessoal.

## O que tem

- **Lançamento rápido em português**:
  - `mercado 120,50 ontem`
  - `+ salário 3500 dia 5`
  - `tv 2000 em 10x no nubank`
  - `netflix 55,90 todo mês`
  - `uber 23,90 pendente`

  A categoria é escolhida sozinha e **aprende com as suas correções**.
- **Cartão de crédito**:
  - dia de fechamento e de vencimento;
  - cada compra na fatura certa, parcelas espalhadas pelos meses;
  - limite usado e pagar a fatura.
- **Contas a pagar e a receber**: atrasadas, próximos 60 dias, "Paguei/Recebi" num clique, contas que se repetem sozinhas e **lembrete** no Windows no dia e na véspera.
- **Visão geral**:
  - saldo, receitas, despesas e o que sobrou;
  - **dicas do mês** (gastos acima da média, maior gasto, quanto custam as assinaturas);
  - gráfico de 12 meses e para onde foi o dinheiro;
  - **previsão do saldo de 90 dias**.
- **Orçamentos** por categoria, com aviso no ritmo do mês.
- **Metas** com quanto guardar por mês, e sugestão de reserva de emergência (6 meses de despesas) ou de capital de giro (3 meses, para empresa).
- **Empresa**:
  - **DRE simplificado**: receita, impostos, custos, pessoal, lucro e margem;
  - **limite do MEI** com a projeção do ano;
  - lembrete do **DAS**;
  - melhores clientes.
- **Gastos fixos e assinaturas** achados sozinhos no histórico, com o custo por ano.
- **Importar extrato** OFX (quase todos os bancos) e CSV (Nubank, Inter...), sem repetir o que já foi importado.
- **Relatórios**: tabela do ano por categoria, CSV para o Excel ou o contador, e relatório do mês em HTML (Ctrl+P salva em PDF).
- **Simuladores**: financiamento (Price e SAC) e juros compostos. São só simulações, não recomendação de investimento.
- **Senha**: criptografia AES-256-GCM com chave derivada da senha (scrypt). Não existe recuperação.
- **Cópias**: uma cópia automática por dia (as últimas 14), mais exportar e importar tudo.
- **IA**: com a IA local, a IA:
  - resume as finanças (DRE e MEI, para empresa);
  - procura lançamentos;
  - **lança** receitas e despesas a partir de uma frase, com a sua confirmação.

## Estrutura

`web/js/`:

| Arquivo | O que faz |
|---|---|
| `core.js` | os cálculos, usados pela tela e pelo motor: saldos, faturas, recorrências, parcelas, orçamentos, DRE, MEI, assinaturas, lançamento rápido, OFX/CSV, simuladores, dados de exemplo |
| `charts.js` | os gráficos |
| `app.js` | a tela |

`module/backend.js` guarda os dados (gravação atômica, senha e cópias), cuida dos lembretes e das ferramentas da IA.

```
npm run icons    # ícones (Lucide) em web/icons.css
# icons/financas.png: npm run module-icons, no repositório da Central
npm run module   # dist/piphin-module-financas-<versão>.zip
```

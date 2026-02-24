# Vozes da Cacauicultura 🍫🌱

Plataforma interativa para mapeamento e valorização da cadeia produtiva do cacau, destacando histórias de produtores, dados regionais e promovendo a conexão real entre o campo e a sociedade.

## ✨ Funcionalidades

- **Mapa das Origens:** Localização geográfica dos produtores de cacau.
- **Histórias de Vida:** Narrativas personalizadas sobre a trajetória de cada produtor.
- **Painel Administrativo:** Gestão de cadastros, aprovação de novas histórias e edição de dados.
- **Cadastro Público:** Permite que novos produtores enviem suas histórias para revisão.

## 🛠️ Tecnologias Utilizadas

- **Frontend:** HTML5, CSS3 (Vanilla), JavaScript (ES6+).
- **Mapas:** [Leaflet.js](https://leafletjs.com/) com OpenStreetMap.
- **Backend:** PHP (API REST).
- **Banco de Dados:** JSON (armazenamento persistente simples).

## 🚀 Como Configurar Localmente

1. **Clone o repositório:**
   ```bash
   git clone https://github.com/jayne-medeiros/vozes-da-cacauicultura.git
   ```

2. **Configure as credenciais:**
   - Renomeie o arquivo `config.example.php` para `config.php`.
   - Edite o `config.php` e defina uma senha segura em `$senhaAdmin`.

3. **Inicie o servidor:**
   - Você pode usar o servidor embutido do PHP na pasta raiz:
   ```bash
   php -S localhost:8000
   ```
   - Acesse `http://localhost:8000` no seu navegador.

## 🔒 Segurança

Os dados reais dos produtores (`produtores.json`) e a pasta de imagens (`uploads/`) estão protegidos pelo `.gitignore` e não são enviados para o repositório público para garantir a privacidade dos envolvidos. Para testes, o projeto inclui o arquivo `produtores.example.json`.

---
Desenvolvido com foco na valorização do agro brasileiro. 🇧🇷

@echo off
chcp 65001 >nul
echo ========================================
echo 🚀 PrimeTech Manager - Deploy Automático
echo ========================================
echo.
echo 📦 Iniciando deploy no Firebase...
echo.

cd /d "%~dp0"

firebase deploy --only hosting

echo.
if %ERRORLEVEL% EQU 0 (
    echo ✅ Deploy concluído com sucesso!
    echo.
    echo 🌐 Sistema disponível em:
    echo    https://primetech-manager.web.app
    echo.
) else (
    echo ❌ Erro no deploy!
    echo.
    echo 💡 Verifique se:
    echo    1. Firebase CLI está instalado: npm install -g firebase-tools
    echo    2. Você está logado: firebase login
    echo.
)

echo.
echo Pressione qualquer tecla para fechar...
pause >nul

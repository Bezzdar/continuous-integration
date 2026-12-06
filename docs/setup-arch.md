# Подготовка Arch Linux

При ответе pacman `404` на пакеты нужно завершить полное обновление системы. Частичное обновление Arch не поддерживается.

```sh
sudo pacman -Syu
sudo pacman -S --needed docker docker-compose kubectl kind github-cli
sudo systemctl enable --now docker
sudo docker version
```

Для запуска Docker без `sudo` можно добавить текущего пользователя в группу `docker`, затем **полностью выйти из сессии и войти снова**:

```sh
sudo usermod -aG docker "$USER"
```

Членство в группе `docker` даёт фактически права root. Если это нежелательно, запускайте Compose через `sudo docker compose` и соответственно используйте `sudo` для команд Makefile, которые обращаются к Docker. Для локального kind нужен доступ к Docker daemon.

После перезагрузки проверить `docker compose version`, `kubectl version --client`, `kind version`, `gh --version` и `docker info`. Не запускать `make up`, пока `docker info` не завершится успешно.

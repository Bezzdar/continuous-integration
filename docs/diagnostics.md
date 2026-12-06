# Диагностика, 2026-12-06

Node.js 26.12.0, npm 12.2.1, Git 2.56.0. Docker, Compose, Yarn, gh, kubectl и kind отсутствуют в PATH. RAM 31 GiB, доступно 24 GiB. Диск /home: 303 GiB свободно. Порты 9000–9002 не заняты. Книга Поповой представлена сканированным PDF без текстового слоя; изучен отчёт по практике № 4.

После системного обновления 2026-12-06 установлены Docker 29.10.1, Compose 5.8.1, kubectl 1.37.3, kind 0.33.0 и GitHub CLI 2.106.1. `docker compose config --quiet` завершился успешно. Docker daemon пока inactive; пользователь gleb не в группе docker.

Первый запуск Docker daemon после pacman -Syu не удался: текущее ядро 7.2.11-arch1-1, установлены модули только для 7.3.6-arch1-2; `modinfo overlay` и `modinfo nf_tables` возвращают ошибку. Требуется перезагрузка.

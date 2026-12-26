1- docker compose restart analyzer


docker exec kashif-analyzer python -m app.tests.selftest_ssrf
docker exec kashif-analyzer python -m app.tests.selftest_url
docker exec kashif-analyzer python -m app.tests.selftest_domain
docker exec kashif-analyzer python -m app.tests.selftest_feeds
docker exec kashif-analyzer python -m app.tests.selftest_analyse
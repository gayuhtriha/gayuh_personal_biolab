#!/bin/sh
cd ~/workspace/garmin_base_graph || exit 99
echo "=== df sebelum ===" > hidden_files/d191g_penutup_bersihkan_tmp.log
df -h /tmp >> hidden_files/d191g_penutup_bersihkan_tmp.log
python3 deploy_tools.py bersihkan-tmp >> hidden_files/d191g_penutup_bersihkan_tmp.log 2>&1
echo "bersihkan exit=$?" >> hidden_files/d191g_penutup_bersihkan_tmp.log
df -h /tmp >> hidden_files/d191g_penutup_bersihkan_tmp.log
python3 tests_report.py > hidden_files/d191g_penutup_report.log 2>&1; echo "report exit=$?" >> hidden_files/d191g_penutup_report.log
python3 tests_hermetik.py > hidden_files/d191g_penutup_hermetik.log 2>&1; echo "hermetik exit=$?" >> hidden_files/d191g_penutup_hermetik.log
python3 tests_pipeline.py > hidden_files/d191g_penutup_pipeline.log 2>&1; echo "pipeline exit=$?" >> hidden_files/d191g_penutup_pipeline.log
cd ~/workspace/ts-spaces/gayuh-biolab-graph || exit 98
bun test > ~/workspace/garmin_base_graph/hidden_files/d191g_penutup_bun.log 2>&1; echo "bun exit=$?" >> ~/workspace/garmin_base_graph/hidden_files/d191g_penutup_bun.log
bun run typecheck > ~/workspace/garmin_base_graph/hidden_files/d191g_penutup_typecheck.log 2>&1; echo "typecheck exit=$?" >> ~/workspace/garmin_base_graph/hidden_files/d191g_penutup_typecheck.log
echo SELESAI > ~/workspace/garmin_base_graph/hidden_files/d191g_penutup_tahap1.done

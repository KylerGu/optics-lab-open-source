"""Reproducible measurement of E7 prompt & tool slimming and backend test count.

Run from repository root: python -X utf8 scripts/measure_prompt_slimming.py
"""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.prompt_modules import RESEARCH_CORE_ORDER, SPATIAL_CORE_ORDER, detect_topics
from backend.research_agent import (
    TOOLS as RESEARCH_TOOLS,
    ResearchWorkspace,
    build_research_prompt,
    research_tools_for,
)
from backend.spatial import SpatialExperiment
from backend.spatial_agent import (
    TOOLS as SPATIAL_TOOLS,
    build_spatial_prompt,
    spatial_tools_for,
)


def pct_reduction(part: int, full: int) -> float:
    """Calculate percentage reduction relative to the full definition."""
    return 100.0 * (1.0 - part / full)


def main() -> None:
    """Measure prompt/tool character counts and print backend test count."""
    ws = ResearchWorkspace()
    full_rp = build_research_prompt(ws, set(RESEARCH_CORE_ORDER))
    full_rt = json.dumps(RESEARCH_TOOLS, ensure_ascii=False)
    full_r_total = len(full_rp) + len(full_rt)

    qa_msg = "你好，什么是瑞利长度？"
    qa_topics = detect_topics([qa_msg])
    qa_rp = build_research_prompt(ws, qa_topics)
    qa_tools = research_tools_for(ws, qa_topics, [qa_msg])
    qa_rt = json.dumps(qa_tools, ensure_ascii=False)
    qa_total = len(qa_rp) + len(qa_rt)

    dual_msg = "以12 mW激光源完成双路分光搭建，扫描透过率20%到80%筛选方案"
    dual_topics = detect_topics([dual_msg])
    dual_rp = build_research_prompt(ws, dual_topics)
    dual_tools = research_tools_for(ws, dual_topics, [dual_msg])
    dual_rt = json.dumps(dual_tools, ensure_ascii=False)
    dual_total = len(dual_rp) + len(dual_rt)

    exp = SpatialExperiment.model_validate(
        {
            "schemaVersion": 2,
            "name": "基础光路",
            "elements": [
                {"id": "s", "kind": "laser", "name": "激光", "position": [0, 60, 0], "beamModel": "parallel", "beamRadiusMm": 1},
                {"id": "l", "kind": "lens", "name": "透镜", "position": [100, 60, 0], "focalLengthMm": 100},
                {"id": "sc", "kind": "screen", "name": "观察屏", "position": [200, 60, 0]},
            ],
        }
    )
    full_sp = build_spatial_prompt(exp, set(SPATIAL_CORE_ORDER))
    full_st = json.dumps(SPATIAL_TOOLS, ensure_ascii=False)
    full_s_total = len(full_sp) + len(full_st)

    sp_msg = "帮我搭一个准直激光聚焦光路"
    sp_topics = detect_topics([sp_msg], elements=exp.elements)
    min_sp = build_spatial_prompt(exp, sp_topics)
    min_tools = spatial_tools_for(exp.elements, sp_topics, [sp_msg])
    min_st = json.dumps(min_tools, ensure_ascii=False)
    min_s_total = len(min_sp) + len(min_st)

    suite = unittest.defaultTestLoader.discover(str(ROOT / "backend" / "tests"))

    print(f"Research Full : prompt={len(full_rp)} chars, tools={len(full_rt)} chars ({len(RESEARCH_TOOLS)} tools), total={full_r_total}")
    print(
        f"Research QA   : prompt={len(qa_rp)} chars (-{pct_reduction(len(qa_rp), len(full_rp)):.1f}%), "
        f"tools={len(qa_rt)} chars ({len(qa_tools)} tools, -{pct_reduction(len(qa_rt), len(full_rt)):.1f}%), "
        f"total={qa_total} (-{pct_reduction(qa_total, full_r_total):.1f}%)"
    )
    print(
        f"Research Dual : prompt={len(dual_rp)} chars (-{pct_reduction(len(dual_rp), len(full_rp)):.1f}%), "
        f"tools={len(dual_rt)} chars ({len(dual_tools)} tools), "
        f"total={dual_total} (-{pct_reduction(dual_total, full_r_total):.1f}%)"
    )
    print(f"Spatial Full  : prompt={len(full_sp)} chars, tools={len(full_st)} chars ({len(SPATIAL_TOOLS)} tools), total={full_s_total}")
    print(
        f"Spatial Basic : prompt={len(min_sp)} chars (-{pct_reduction(len(min_sp), len(full_sp)):.1f}%), "
        f"tools={len(min_st)} chars ({len(min_tools)} tools, -{pct_reduction(len(min_st), len(full_st)):.1f}%), "
        f"total={min_s_total} (-{pct_reduction(min_s_total, full_s_total):.1f}%)"
    )
    print(f"Backend discovered test cases: {suite.countTestCases()}")


if __name__ == "__main__":
    main()

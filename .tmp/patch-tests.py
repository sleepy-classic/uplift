import re, subprocess, pathlib
out = subprocess.run("node --test tests/*.test.mjs", capture_output=True, text=True, shell=True).stdout
part = out.split("✖ failing tests:")[-1]
files = sorted(set(re.findall(r'\(?file:///workspace/chats/[^)\s]*/(tests/[\w.-]+\.mjs)', part)))
print("failing files:", files)
for rel in files:
    p = pathlib.Path(rel)
    src = p.read_text(encoding="utf-8")
    if "loadAllLanguages" in src: continue
    m = re.search(r'import\(\s*([^)]*i18n\.js[^)]*)\)', src)
    spec = m.group(1) if m else None
    if not spec:
        m2 = re.search(r'from\s+("[^"]*i18n\.js")', src)
        spec = m2.group(1) if m2 else None
    if not spec:
        print("no i18n import:", rel); continue
    note = "// The dictionary is split per language now. These checks want all five.\n"
    call = f"{{ const i18nAll = await import({spec}); if (i18nAll.loadAllLanguages) await i18nAll.loadAllLanguages(); }}\n"
    idx = re.search(r'^test\(', src, re.M)
    if not idx:
        print("no test( marker:", rel); continue
    src = src[:idx.start()] + note + call + "\n" + src[idx.start():]
    p.write_text(src, encoding="utf-8")
    print("patched", rel)

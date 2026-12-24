// Publica web/ en la rama gh-pages (un solo commit, sin tocar la rama de trabajo): npm run publicar
import { execFileSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import os from 'os';
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'arista-')), env = { ...process.env, GIT_INDEX_FILE: path.join(d, 'index'), GIT_WORK_TREE: path.resolve('web'), GIT_DIR: path.resolve('.git') }, git = (...a) => execFileSync('git', a, { env, encoding: 'utf8', maxBuffer: 1e8 }).trim();
git('add', '-A', '-f', '.'); const c = git('commit-tree', git('write-tree'), '-m', 'Versión web de Arista'); execFileSync('git', ['-c', 'http.postBuffer=524288000', 'push', '-f', 'origin', c + ':refs/heads/gh-pages'], { stdio: 'inherit' }); fs.rmSync(d, { recursive: true });

<?php

namespace App\Console\Commands;

use App\Models\JudgeLanguage;
use App\Services\Judge0Service;
use Illuminate\Console\Command;

class SyncJudgeLanguages extends Command
{
    protected $signature = 'judge0:sync-languages';

    protected $description = 'Sync supported programming languages from the Judge0 server';

    public function handle(Judge0Service $judge0): int
    {
        $languages = $judge0->getLanguages();

        $inactiveIds = [43, 44, 89]; // Plain Text, Executable, Multi-file program
        $synced = 0;

        foreach ($languages as $lang) {
            $judge0Id = (int) $lang['id'];
            $name = (string) $lang['name'];
            $monaco = $this->resolveMonacoLanguage($name);

            JudgeLanguage::updateOrCreate(
                ['judge0_id' => $judge0Id],
                [
                    'name' => $name,
                    'monaco_language' => $monaco,
                    'default_template' => $this->defaultTemplate($monaco),
                    'is_active' => ! in_array($judge0Id, $inactiveIds, true),
                ]
            );

            $synced++;
        }

        $this->info("Synced {$synced} Judge0 languages.");

        return self::SUCCESS;
    }

    protected function resolveMonacoLanguage(string $name): string
    {
        $lower = strtolower($name);

        return match (true) {
            str_starts_with($lower, 'c++') => 'cpp',
            str_starts_with($lower, 'c#') => 'csharp',
            str_starts_with($lower, 'c (') => 'c',
            str_starts_with($lower, 'python') => 'python',
            str_starts_with($lower, 'java ') || $lower === 'java' => 'java',
            str_starts_with($lower, 'javascript') => 'javascript',
            str_starts_with($lower, 'typescript') => 'typescript',
            str_starts_with($lower, 'go ') => 'go',
            str_starts_with($lower, 'rust') => 'rust',
            str_starts_with($lower, 'php') => 'php',
            str_starts_with($lower, 'ruby') => 'ruby',
            str_starts_with($lower, 'kotlin') => 'kotlin',
            str_starts_with($lower, 'swift') => 'swift',
            str_starts_with($lower, 'sql') => 'sql',
            str_starts_with($lower, 'bash') => 'shell',
            default => 'plaintext',
        };
    }

    protected function defaultTemplate(string $monaco): string
    {
        return match ($monaco) {
            'python' => "import sys\n\ndef solve():\n    data = sys.stdin.read().strip()\n    # Write your solution here\n    print(data)\n\nif __name__ == '__main__':\n    solve()\n",
            'cpp' => "#include <iostream>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n    // Write your solution here\n    return 0;\n}\n",
            'c' => "#include <stdio.h>\n\nint main(void) {\n    // Write your solution here\n    return 0;\n}\n",
            'java' => "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write your solution here\n    }\n}\n",
            'javascript' => "const fs = require('fs');\nconst input = fs.readFileSync(0, 'utf-8').trim();\n\n// Write your solution here\nconsole.log(input);\n",
            'typescript' => "import * as fs from 'fs';\nconst input: string = fs.readFileSync(0, 'utf-8').trim();\n\n// Write your solution here\nconsole.log(input);\n",
            'php' => "<?php\n\$input = trim(stream_get_contents(STDIN));\n// Write your solution here\necho \$input . PHP_EOL;\n",
            'go' => "package main\n\nimport (\n\t\"bufio\"\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n\tscanner := bufio.NewScanner(os.Stdin)\n\t_ = scanner\n\tfmt.Println()\n}\n",
            default => "// Write your solution here\n",
        };
    }
}

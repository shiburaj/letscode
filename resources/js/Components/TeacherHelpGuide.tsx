import React, { useState } from 'react';
import {
    AlertTriangle,
    BookOpen,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    FileCode2,
    FileJson,
    FileText,
    FolderArchive,
    HelpCircle,
    Lightbulb,
    Sparkles,
    Terminal,
} from 'lucide-react';

interface TeacherHelpGuideProps {
    defaultOpen?: boolean;
}

export default function TeacherHelpGuide({ defaultOpen = false }: TeacherHelpGuideProps) {
    const [open, setOpen] = useState(defaultOpen);
    const [activeSection, setActiveSection] = useState<'problem' | 'testcases' | 'pitfalls' | 'checklist'>('problem');

    return (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 dark:bg-sky-950/20 overflow-hidden shadow-xs">
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-sky-500/10 transition cursor-pointer"
            >
                <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                        <HelpCircle className="w-4 h-4" />
                    </div>
                    <div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            First-Time Teacher Guide
                            <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-semibold uppercase tracking-wide">
                                Help
                            </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            Learn how to structure problems and add test cases so Judge0 auto-grading works reliably.
                        </p>
                    </div>
                </div>

                <span className="text-slate-500 dark:text-slate-400 shrink-0">
                    {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
            </button>

            {open && (
                <div className="border-t border-sky-500/20 bg-white dark:bg-slate-900/80 p-5 space-y-5 animate-fade-up">
                    {/* Sub-tabs */}
                    <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
                        {(
                            [
                                ['problem', '1. Writing Problems', BookOpen],
                                ['testcases', '2. Adding Test Cases', Terminal],
                                ['pitfalls', '3. Common Pitfalls', AlertTriangle],
                                ['checklist', '4. Pre-Publish Checklist', CheckCircle2],
                            ] as const
                        ).map(([id, label, Icon]) => (
                            <button
                                key={id}
                                type="button"
                                onClick={() => setActiveSection(id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                    activeSection === id
                                        ? 'bg-sky-600 text-white shadow-xs'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                {label}
                            </button>
                        ))}
                    </div>

                    {/* Section 1: How to Form Problems */}
                    {activeSection === 'problem' && (
                        <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                    <Lightbulb className="w-4 h-4 text-amber-500" />
                                    How LetsCode Auto-Grading Works
                                </h3>
                                <p className="leading-relaxed">
                                    Student programs are compiled and run by <strong>Judge0</strong> using standard input (
                                    <code className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">stdin</code>) and standard output (
                                    <code className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">stdout</code>).
                                    Judge0 feeds each test case&apos;s <code>stdin</code> into the student&apos;s program and compares what the program prints directly against your <code>expected_output</code>.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2">
                                    <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                                        Good Problem Structure (Recommended)
                                    </div>
                                    <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300">
                                        <li><strong>Problem Statement:</strong> Clear goal in 1–3 sentences.</li>
                                        <li><strong>Input Format:</strong> Exactly what is passed on each line (e.g., &ldquo;First line: integer N. Second line: N space-separated integers&rdquo;).</li>
                                        <li><strong>Output Format:</strong> Exact format expected (e.g., &ldquo;Print a single integer, no extra text&rdquo;).</li>
                                        <li><strong>Constraints:</strong> Value ranges (e.g., <code>1 ≤ N ≤ 1000</code>, negative numbers allowed?).</li>
                                        <li><strong>Java class name note:</strong> Remind Java students to always use <code>public class Main</code>.</li>
                                    </ul>
                                </div>

                                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                        <FileText className="w-3.5 h-3.5 text-sky-500" />
                                        Example Problem Template (Markdown)
                                    </div>
                                    <pre className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap text-slate-800 dark:text-slate-200">{`Given two integers A and B, print their sum.

### Input Format
- A single line containing two space-separated integers A and B.

### Output Format
- Print a single integer: the value of A + B.

### Constraints
- -10^9 <= A, B <= 10^9`}</pre>
                                </div>
                            </div>

                            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5">
                                <div className="font-semibold text-amber-800 dark:text-amber-300 mb-1">
                                    Important: No Interactive Prompts!
                                </div>
                                <p className="leading-relaxed">
                                    Tell students <strong>NOT</strong> to print prompts like{' '}
                                    <code className="px-1 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300">input(&quot;Enter N: &quot;)</code> or{' '}
                                    <code className="px-1 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300">printf(&quot;The sum is: %d&quot;, sum)</code>.
                                    Everything printed to stdout is compared to <code>expected_output</code>—extra labels cause <strong>Wrong Answer</strong>!
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Section 2: 5 Ways to Add Test Cases */}
                    {activeSection === 'testcases' && (
                        <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
                            <p className="leading-relaxed">
                                LetsCode supports <strong>5 ways</strong> to add test cases once a task is saved. Mark 1–2 easy cases as <strong>Sample (Visible)</strong> so students can verify their input/output parsing, and keep the remaining edge/stress cases as <strong>Hidden</strong> for grading.
                            </p>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1.5">
                                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                        <Terminal className="w-3.5 h-3.5 text-emerald-500" />
                                        Manual Form
                                    </div>
                                    <p>Type or paste one <code>stdin</code> and <code>expected_output</code> at a time. Best for small classroom tasks with 3–5 cases.</p>
                                </div>

                                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1.5">
                                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                        <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                                        Auto-Generate (Judge0)
                                    </div>
                                    <p>Paste your own working solution + a list of <code>stdin</code> inputs. Judge0 executes your code and fills every <code>expected_output</code> automatically to prevent typos.</p>
                                </div>

                                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1.5">
                                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                        <FolderArchive className="w-3.5 h-3.5 text-amber-500" />
                                        ZIP Archive Upload
                                    </div>
                                    <p>Upload a single <code>.zip</code> containing paired <code>01.in</code>/<code>01.out</code> (or <code>.ans</code>) files. Folder names containing <code>sample</code> or <code>hidden</code> are auto-detected.</p>
                                </div>

                                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1.5">
                                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                        <FileJson className="w-3.5 h-3.5 text-indigo-500" />
                                        JSON / CSV Import
                                    </div>
                                    <p>Paste or upload JSON arrays or CSV spreadsheets with columns <code>stdin, expected_output, is_sample, points</code>. Great for Excel or script-generated suites.</p>
                                </div>

                                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1.5">
                                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                        <FileCode2 className="w-3.5 h-3.5 text-slate-500" />
                                        .in / .out Pairs
                                    </div>
                                    <p>Select multiple matching <code>.in</code> and <code>.out</code>/<code>.ans</code> files directly from your computer in one upload.</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                                        JSON Format Example
                                    </div>
                                    <pre className="rounded bg-slate-950 text-slate-100 p-2.5 font-mono text-[11px] overflow-x-auto">{`[
  { "stdin": "2 3\\n", "expected_output": "5\\n", "is_sample": true, "points": 25 },
  { "stdin": "-4 9\\n", "expected_output": "5\\n", "is_sample": false, "points": 25 }
]`}</pre>
                                </div>
                                <div>
                                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                                        CSV Format Example (with header)
                                    </div>
                                    <pre className="rounded bg-slate-950 text-slate-100 p-2.5 font-mono text-[11px] overflow-x-auto">{`stdin,expected_output,is_sample,points
"2 3",5,true,25
"-4 9",5,false,25`}</pre>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Section 3: Common Pitfalls */}
                    {activeSection === 'pitfalls' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-300">
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1">
                                <div className="font-semibold text-slate-900 dark:text-white">Extra Spaces or Labels</div>
                                <p>Printing <code>Answer: 5</code> instead of <code>5</code> will fail. Specify exact spacing and formatting in your Output Format section.</p>
                            </div>
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1">
                                <div className="font-semibold text-slate-900 dark:text-white">Floating-Point Precision</div>
                                <p>Judge0 uses exact text comparison. Always ask students to round to a fixed number of decimals (e.g., <code>2 decimal places</code> like <code>3.14</code>).</p>
                            </div>
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1">
                                <div className="font-semibold text-slate-900 dark:text-white">Multiple Valid Answers</div>
                                <p>If a task has more than one valid output (e.g., any pair of indices), define a deterministic tie-breaker (e.g., &ldquo;print in ascending order&rdquo; or &ldquo;print the smallest index first&rdquo;).</p>
                            </div>
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1">
                                <div className="font-semibold text-slate-900 dark:text-white">Windows Line Endings (CRLF)</div>
                                <p>LetsCode automatically converts <code>\r\n</code> to Linux <code>\n</code> when saving test cases so Python/C++/Java inputs won&apos;t break inside Judge0.</p>
                            </div>
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1">
                                <div className="font-semibold text-slate-900 dark:text-white">Empty Input Problems</div>
                                <p>You can leave <code>stdin</code> blank if a task takes no input (e.g., &ldquo;Print all primes from 1 to 100&rdquo;).</p>
                            </div>
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1">
                                <div className="font-semibold text-slate-900 dark:text-white">Language Starter Code</div>
                                <p>Give students clean starter code that already reads <code>stdin</code>—especially helpful for beginners using Node.js, Java, or C++.</p>
                            </div>
                        </div>
                    )}

                    {/* Section 4: Pre-Publish Checklist */}
                    {activeSection === 'checklist' && (
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                            <p className="font-semibold text-slate-900 dark:text-white mb-2">
                                Before checking &ldquo;Published&rdquo;, verify:
                            </p>
                            {[
                                'Input Format, Output Format, and Constraints are clearly stated with no ambiguity.',
                                'At least 1–2 simple test cases are marked Sample (Visible) so students can test with "Run Samples".',
                                'Hidden test cases include edge cases (0, negative numbers, duplicates, minimum/maximum bounds).',
                                'Total points across all test cases match your intended grading scale (e.g., 100 pts).',
                                'You clicked "Test Solution" and confirmed a correct solution gets 100% Accepted on Judge0.',
                                'Visibility is set properly: Public (all or enrolled class students) vs Private (requires 6-digit code).',
                            ].map((item) => (
                                <div key={item} className="flex items-start gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                                    <span>{item}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

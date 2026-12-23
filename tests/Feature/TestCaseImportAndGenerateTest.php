<?php

namespace Tests\Feature;

use App\Models\JudgeLanguage;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use ZipArchive;

class TestCaseImportAndGenerateTest extends TestCase
{
    use RefreshDatabase;

    private function seedTeacherAndTask(): array
    {
        $teacher = User::factory()->create(['role' => User::ROLE_TEACHER]);
        $student = User::factory()->create(['role' => User::ROLE_STUDENT]);
        $python = JudgeLanguage::create([
            'judge0_id' => 71,
            'name' => 'Python (3.8.1)',
            'monaco_language' => 'python',
            'is_active' => true,
        ]);

        $task = Task::create([
            'teacher_id' => $teacher->id,
            'title' => 'Sum Two Numbers',
            'slug' => 'sum-two-numbers',
            'description' => 'Print a + b',
            'difficulty' => 'easy',
            'time_limit_sec' => 2.0,
            'memory_limit_kb' => 128000,
            'is_published' => false,
        ]);
        $task->languages()->sync([$python->id => ['starter_code' => '']]);

        return [$teacher, $student, $python, $task];
    }

    public function test_teacher_can_import_test_cases_from_zip_with_folder_autodetect(): void
    {
        [$teacher, , , $task] = $this->seedTeacherAndTask();

        $zipPath = tempnam(sys_get_temp_dir(), 'lc_tc_').'.zip';
        $zip = new ZipArchive();
        $zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $zip->addFromString('samples/01.in', "2 3\r\n");
        $zip->addFromString('samples/01.out', "5\r\n");
        $zip->addFromString('hidden/02.in', "10 20\r\n");
        $zip->addFromString('hidden/02.ans', "30\r\n");
        $zip->addFromString('__MACOSX/._01.in', 'junk');
        $zip->close();

        $file = new UploadedFile($zipPath, 'cases.zip', 'application/zip', null, true);

        try {
            $this->actingAs($teacher)->post("/teacher/tasks/{$task->slug}/test-cases/import-zip", [
                'archive' => $file,
                'points' => 25,
                'is_sample' => false,
                'auto_detect_sample' => true,
            ])->assertRedirect();
        } finally {
            @unlink($zipPath);
        }

        $cases = $task->testCases()->get();
        $this->assertCount(2, $cases);

        $sample = $cases->firstWhere('is_sample', true);
        $hidden = $cases->firstWhere('is_sample', false);

        $this->assertNotNull($sample);
        $this->assertSame("2 3\n", $sample->stdin);
        $this->assertSame("5\n", $sample->expected_output);
        $this->assertSame(25, $sample->points);

        $this->assertNotNull($hidden);
        $this->assertSame("10 20\n", $hidden->stdin);
        $this->assertSame("30\n", $hidden->expected_output);
    }

    public function test_teacher_can_import_test_cases_from_json_and_csv(): void
    {
        [$teacher, , , $task] = $this->seedTeacherAndTask();

        // JSON import
        $json = json_encode([
            ['stdin' => "1 2\r\n", 'expected_output' => "3\r\n", 'is_sample' => true, 'points' => 20],
            ['stdin' => "5 7\n", 'expected_output' => "12\n", 'is_sample' => false, 'points' => 30],
        ]);

        $this->actingAs($teacher)->post("/teacher/tasks/{$task->slug}/test-cases/import-structured", [
            'format' => 'json',
            'payload' => $json,
            'points' => 10,
            'is_sample' => false,
        ])->assertRedirect();

        $this->assertCount(2, $task->testCases()->get());

        // CSV import with header and quoted multiline stdin
        $csv = "stdin,expected_output,is_sample,points\n\"-1 1\",0,false,25\n\"100 200\",300,true,25\n";

        $this->actingAs($teacher)->post("/teacher/tasks/{$task->slug}/test-cases/import-structured", [
            'format' => 'csv',
            'payload' => $csv,
            'points' => 10,
            'is_sample' => false,
        ])->assertRedirect();

        $cases = $task->testCases()->get();
        $this->assertCount(4, $cases);
        $this->assertSame(100, (int) $cases->sum('points'));
        $this->assertSame("0", $cases[2]->expected_output);
        $this->assertFalse($cases[2]->is_sample);
        $this->assertTrue($cases[3]->is_sample);
    }

    public function test_teacher_can_generate_and_save_test_cases_via_reference_solution(): void
    {
        [$teacher, , $python, $task] = $this->seedTeacherAndTask();

        Http::fake([
            '*/submissions/batch?base64_encoded=true' => Http::response([
                ['token' => 'gen-1'],
                ['token' => 'gen-2'],
            ], 201),
            '*/submissions/batch*' => Http::response([
                'submissions' => [
                    [
                        'token' => 'gen-1',
                        'status' => ['id' => 3, 'description' => 'Accepted'],
                        'stdout' => base64_encode("5\n"),
                        'stderr' => null,
                        'compile_output' => null,
                        'time' => '0.012',
                        'memory' => 9000,
                    ],
                    [
                        'token' => 'gen-2',
                        'status' => ['id' => 3, 'description' => 'Accepted'],
                        'stdout' => base64_encode("30\n"),
                        'stderr' => null,
                        'compile_output' => null,
                        'time' => '0.014',
                        'memory' => 9100,
                    ],
                ],
            ], 200),
        ]);

        // Preview only (save=false)
        $preview = $this->actingAs($teacher)->postJson("/teacher/tasks/{$task->slug}/test-cases/generate", [
            'judge_language_id' => $python->id,
            'source_code' => 'a, b = map(int, input().split()); print(a + b)',
            'cases' => [
                ['stdin' => "2 3\n", 'is_sample' => true, 'points' => 40],
                ['stdin' => "10 20\n", 'is_sample' => false, 'points' => 60],
            ],
            'save' => false,
        ]);

        $preview->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('saved_count', 0)
            ->assertJsonPath('results.0.expected_output', "5\n")
            ->assertJsonPath('results.1.expected_output', "30\n");

        $this->assertCount(0, $task->testCases()->get());

        // Save (save=true)
        $saved = $this->actingAs($teacher)->postJson("/teacher/tasks/{$task->slug}/test-cases/generate", [
            'judge_language_id' => $python->id,
            'source_code' => 'a, b = map(int, input().split()); print(a + b)',
            'cases' => [
                ['stdin' => "2 3\n", 'is_sample' => true, 'points' => 40],
                ['stdin' => "10 20\n", 'is_sample' => false, 'points' => 60],
            ],
            'save' => true,
        ]);

        $saved->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('saved_count', 2);

        $cases = $task->testCases()->get();
        $this->assertCount(2, $cases);
        $this->assertSame("5\n", $cases[0]->expected_output);
        $this->assertTrue($cases[0]->is_sample);
        $this->assertSame(60, $cases[1]->points);
    }

    public function test_students_cannot_use_test_case_import_or_generate_endpoints(): void
    {
        [, $student, $python, $task] = $this->seedTeacherAndTask();

        $this->actingAs($student)->post("/teacher/tasks/{$task->slug}/test-cases/import-zip", [])->assertForbidden();
        $this->actingAs($student)->post("/teacher/tasks/{$task->slug}/test-cases/import-structured", [])->assertForbidden();
        $this->actingAs($student)->postJson("/teacher/tasks/{$task->slug}/test-cases/generate", [
            'judge_language_id' => $python->id,
            'source_code' => 'print(1)',
            'cases' => [['stdin' => '', 'is_sample' => true, 'points' => 10]],
        ])->assertForbidden();
    }
}

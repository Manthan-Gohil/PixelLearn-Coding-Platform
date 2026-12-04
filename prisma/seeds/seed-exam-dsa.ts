import prisma from "../../src/lib/prisma";

// ─── LeetCode-style DSA Exam ─────────────────────────────────────────────────
// Two problems judged in function mode: the candidate writes only the
// Solution method (exactly like LeetCode), and the platform appends a hidden
// harness that reads the test-case stdin, calls the method, and prints the
// answer for comparison.

const EXAM_ID = "dsa-exam-two-sum-single-number";

const LANG_ORDER = ["cpp", "c", "java", "python"];

const TWO_SUM_ID = "exam-dsa-two-sum";
const SINGLE_NUMBER_ID = "exam-dsa-single-number";

const CPP_PREFIX = `#include <bits/stdc++.h>
using namespace std;

`;

const C_PREFIX = `#include <stdio.h>
#include <stdlib.h>

`;

const JAVA_PREFIX = `import java.util.*;

`;

const PYTHON_PREFIX = `from typing import List

`;

const twoSumJudgeConfig = {
  mode: "function",
  functionName: "twoSum",
  templates: {
    cpp: `class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        
    }
};
`,
    c: `int* twoSum(int* nums, int numsSize, int target, int* returnSize) {
    
}
`,
    java: `class Solution {
    public int[] twoSum(int[] nums, int target) {
        
    }
}
`,
    python: `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        
`,
  },
  prefixes: {
    cpp: CPP_PREFIX,
    c: C_PREFIX,
    java: JAVA_PREFIX,
    python: PYTHON_PREFIX,
  },
  suffixes: {
    cpp: `int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<int> nums(n);
    for (int i = 0; i < n; i++) cin >> nums[i];
    int target;
    cin >> target;

    vector<int> result = Solution().twoSum(nums, target);
    sort(result.begin(), result.end());
    for (size_t i = 0; i < result.size(); i++) {
        if (i > 0) cout << " ";
        cout << result[i];
    }
    return 0;
}
`,
    c: `int main(void) {
    int n;
    if (scanf("%d", &n) != 1) return 1;

    int *nums = (int *)malloc(n * sizeof(int));
    if (!nums) return 1;
    for (int i = 0; i < n; i++) scanf("%d", &nums[i]);

    int target;
    scanf("%d", &target);

    int returnSize = 0;
    int *result = twoSum(nums, n, target, &returnSize);
    if (result && returnSize == 2) {
        int a = result[0];
        int b = result[1];
        if (a > b) { int t = a; a = b; b = t; }
        printf("%d %d", a, b);
    }

    free(nums);
    return 0;
}
`,
    java: `class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();

        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();
        int target = sc.nextInt();

        int[] result = new Solution().twoSum(nums, target);
        if (result != null && result.length == 2) {
            Arrays.sort(result);
            System.out.print(result[0] + " " + result[1]);
        }
    }
}
`,
    python: `import sys

def _pixellearn_main():
    data = sys.stdin.read().split()
    if not data:
        return
    idx = 0
    n = int(data[idx]); idx += 1
    nums = [int(x) for x in data[idx:idx + n]]; idx += n
    target = int(data[idx])
    result = Solution().twoSum(nums, target)
    print(" ".join(str(x) for x in sorted(result)))

_pixellearn_main()
`,
  },
};

const singleNumberJudgeConfig = {
  mode: "function",
  functionName: "singleNumber",
  templates: {
    cpp: `class Solution {
public:
    int singleNumber(vector<int>& nums) {
        
    }
};
`,
    c: `int singleNumber(int* nums, int numsSize) {
    
}
`,
    java: `class Solution {
    public int singleNumber(int[] nums) {
        
    }
}
`,
    python: `class Solution:
    def singleNumber(self, nums: List[int]) -> int:
        
`,
  },
  prefixes: {
    cpp: CPP_PREFIX,
    c: C_PREFIX,
    java: JAVA_PREFIX,
    python: PYTHON_PREFIX,
  },
  suffixes: {
    cpp: `int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<int> nums(n);
    for (int i = 0; i < n; i++) cin >> nums[i];
    cout << Solution().singleNumber(nums);
    return 0;
}
`,
    c: `int main(void) {
    int n;
    if (scanf("%d", &n) != 1) return 1;

    int *nums = (int *)malloc(n * sizeof(int));
    if (!nums) return 1;
    for (int i = 0; i < n; i++) scanf("%d", &nums[i]);

    printf("%d", singleNumber(nums, n));
    free(nums);
    return 0;
}
`,
    java: `class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();

        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();

        System.out.print(new Solution().singleNumber(nums));
    }
}
`,
    python: `import sys

def _pixellearn_main():
    data = sys.stdin.read().split()
    if not data:
        return
    n = int(data[0])
    nums = [int(x) for x in data[1:1 + n]]
    print(Solution().singleNumber(nums))

_pixellearn_main()
`,
  },
};

const TWO_SUM_TEST_CASES = [
  { id: "exam-dsa-two-sum-tc1", input: "4\n2 7 11 15\n9", output: "0 1", isSample: true },
  { id: "exam-dsa-two-sum-tc2", input: "3\n3 2 4\n6", output: "1 2", isSample: true },
  { id: "exam-dsa-two-sum-tc3", input: "2\n3 3\n6", output: "0 1", isSample: true },
  { id: "exam-dsa-two-sum-tc4", input: "5\n-1 -2 -3 -4 -5\n-8", output: "2 4", isSample: false },
  { id: "exam-dsa-two-sum-tc5", input: "6\n1 5 3 7 9 2\n11", output: "4 5", isSample: false },
];

const SINGLE_NUMBER_TEST_CASES = [
  { id: "exam-dsa-single-number-tc1", input: "3\n2 2 1", output: "1", isSample: true },
  { id: "exam-dsa-single-number-tc2", input: "5\n4 1 2 1 2", output: "4", isSample: true },
  { id: "exam-dsa-single-number-tc3", input: "1\n1", output: "1", isSample: true },
  { id: "exam-dsa-single-number-tc4", input: "5\n0 0 7 7 9", output: "9", isSample: false },
  { id: "exam-dsa-single-number-tc5", input: "7\n-1 -1 -2 -2 -3 -3 5", output: "5", isSample: false },
];

const TWO_SUM_EXAMPLES = [
  {
    input: "4\n2 7 11 15\n9",
    output: "0 1",
    explanation: "Because nums[0] + nums[1] == 9, we return [0, 1].",
  },
  {
    input: "3\n3 2 4\n6",
    output: "1 2",
    explanation: "Because nums[1] + nums[2] == 6, we return [1, 2].",
  },
  {
    input: "2\n3 3\n6",
    output: "0 1",
    explanation: "Because nums[0] + nums[1] == 6, we return [0, 1].",
  },
];

const SINGLE_NUMBER_EXAMPLES = [
  { input: "3\n2 2 1", output: "1", explanation: "1 appears once, while 2 appears twice." },
  { input: "5\n4 1 2 1 2", output: "4", explanation: "4 appears once, while 1 and 2 appear twice." },
  { input: "1\n1", output: "1", explanation: "The only element appears once." },
];

const TWO_SUM_PROBLEM = {
  id: TWO_SUM_ID,
  title: "Two Sum",
  statement: `Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.

You may assume that each input would have exactly one solution, and you may not use the same element twice.

You can return the answer in any order.`,
  constraints: [
    "2 <= nums.length <= 10^4",
    "-10^9 <= nums[i] <= 10^9",
    "-10^9 <= target <= 10^9",
    "Only one valid answer exists.",
  ],
  inputFormat:
    "Line 1: n — the number of elements in nums\nLine 2: n space-separated integers\nLine 3: target",
  outputFormat:
    "Two space-separated indices i and j (the answer is accepted in any order).",
  examples: TWO_SUM_EXAMPLES,
  difficulty: "easy",
  points: 100,
  timeLimit: 2,
  memoryLimit: 256,
  supportedLangs: LANG_ORDER,
  judgeConfig: twoSumJudgeConfig,
  order: 1,
};

const SINGLE_NUMBER_PROBLEM = {
  id: SINGLE_NUMBER_ID,
  title: "Single Number",
  statement: `Given a non-empty array of integers nums, every element appears twice except for one. Find that single one.

You must implement a solution with a linear runtime complexity and use only constant extra space.`,
  constraints: [
    "1 <= nums.length <= 3 * 10^4",
    "-3 * 10^4 <= nums[i] <= 3 * 10^4",
    "Each element in the array appears twice except for one element which appears only once.",
  ],
  inputFormat: "Line 1: n — the number of elements in nums\nLine 2: n space-separated integers",
  outputFormat: "The integer that appears exactly once.",
  examples: SINGLE_NUMBER_EXAMPLES,
  difficulty: "easy",
  points: 100,
  timeLimit: 2,
  memoryLimit: 256,
  supportedLangs: LANG_ORDER,
  judgeConfig: singleNumberJudgeConfig,
  order: 2,
};

export async function seedDsaExam() {
  const exam = await prisma.exam.upsert({
    where: { id: EXAM_ID },
    create: {
      id: EXAM_ID,
      title: "DSA Coding Test: Two Sum & Single Number",
      description:
        "A timed LeetCode-style assessment with two classic interview problems. Write only the Solution method in C++, C, Java, or Python — the platform runs it against hidden test cases.",
      duration: 45,
      isPublished: true,
    },
    update: {
      title: "DSA Coding Test: Two Sum & Single Number",
      description:
        "A timed LeetCode-style assessment with two classic interview problems. Write only the Solution method in C++, C, Java, or Python — the platform runs it against hidden test cases.",
      duration: 45,
      isPublished: true,
    },
  });

  const problems = [
    { data: TWO_SUM_PROBLEM, testCases: TWO_SUM_TEST_CASES },
    { data: SINGLE_NUMBER_PROBLEM, testCases: SINGLE_NUMBER_TEST_CASES },
  ];

  for (const { data, testCases } of problems) {
    await prisma.examProblem.upsert({
      where: { id: data.id },
      create: {
        id: data.id,
        examId: exam.id,
        title: data.title,
        statement: data.statement,
        constraints: data.constraints,
        inputFormat: data.inputFormat,
        outputFormat: data.outputFormat,
        examples: data.examples,
        difficulty: data.difficulty,
        points: data.points,
        timeLimit: data.timeLimit,
        memoryLimit: data.memoryLimit,
        supportedLangs: data.supportedLangs,
        judgeConfig: data.judgeConfig,
        order: data.order,
      },
      update: {
        examId: exam.id,
        title: data.title,
        statement: data.statement,
        constraints: data.constraints,
        inputFormat: data.inputFormat,
        outputFormat: data.outputFormat,
        examples: data.examples,
        difficulty: data.difficulty,
        points: data.points,
        timeLimit: data.timeLimit,
        memoryLimit: data.memoryLimit,
        supportedLangs: data.supportedLangs,
        judgeConfig: data.judgeConfig,
        order: data.order,
      },
    });

    for (const tc of testCases) {
      await prisma.examTestCase.upsert({
        where: { id: tc.id },
        create: {
          id: tc.id,
          problemId: data.id,
          input: tc.input,
          output: tc.output,
          isSample: tc.isSample,
        },
        update: {
          problemId: data.id,
          input: tc.input,
          output: tc.output,
          isSample: tc.isSample,
        },
      });
    }

    await prisma.examTestCase.deleteMany({
      where: {
        problemId: data.id,
        id: { notIn: testCases.map((tc) => tc.id) },
      },
    });
  }

  await prisma.examProblem.deleteMany({
    where: {
      examId: exam.id,
      id: { notIn: [TWO_SUM_ID, SINGLE_NUMBER_ID] },
    },
  });

  console.log(
    `Seeded exam "${exam.title}" with ${problems.length} problems (${LANG_ORDER.join(", ")}).`,
  );
}

export const DSA_EXAM_ID = EXAM_ID;

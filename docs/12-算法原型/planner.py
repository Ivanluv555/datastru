"""运行：python docs/12-算法原型/planner.py。仅使用 Python 3 标准库。"""

from dataclasses import dataclass
from fractions import Fraction


@dataclass(frozen=True)
class Topic:
    name: str
    minutes: int
    gain: int


@dataclass(frozen=True)
class Course:
    name: str
    credits: Fraction
    weight: Fraction  # 0 到 1
    usual: Fraction
    exam: int
    threshold: Fraction
    topics: tuple

    def grade(self, gain=0):
        return self.usual * (1 - self.weight) + (self.exam + gain) * self.weight


def options(course, budget):
    """科内：每个卷面增益只保留用时最短的分配。"""
    cap = 100 - course.exam
    best = {0: (0, ())}
    for topic in course.topics:
        # 对每个可能的整数增益反推最少分钟，同一分钟只保留实际增益。
        times = {(g * topic.minutes + topic.gain - 1) // topic.gain
                 for g in range(min(cap, topic.gain) + 1)}
        updated = {}
        for prev, (used, path) in best.items():
            for minutes in sorted(times):
                total = used + minutes
                if total > budget:
                    break
                gain = min(cap, prev + minutes * topic.gain // topic.minutes)
                if gain not in updated or total < updated[gain][0]:
                    updated[gain] = total, path + (minutes,)
                if gain == cap:
                    break
        best = updated
    for gain, (used, path) in best.items():
        weighted = course.credits * course.weight * gain
        earned = course.credits if course.grade(gain) >= course.threshold else 0
        yield used, weighted, earned, gain, path


def solve(choices, budget, goal):
    """科间：按用时合并，删除用时更多且目标不优的方案。"""
    states = {0: ((0, 0), ())}
    for course_options in choices:
        merged = {}
        for used, (score, path) in states.items():
            for minutes, weighted, earned, gain, allocation in course_options:
                total = used + minutes
                if total > budget:
                    continue
                first, second = (weighted, earned) if goal == 'A' else (earned, weighted)
                value = score[0] + first, score[1] + second
                if total not in merged or value > merged[total][0]:
                    merged[total] = value, path + ((gain, allocation),)
        states = {}
        highest = None
        for used in sorted(merged):
            if highest is None or merged[used][0] > highest:
                states[used] = merged[used]
                highest = merged[used][0]
    used = max(states)
    return used, states[used][1]


def fmt(value):
    return f'{float(value):.4f}'.rstrip('0').rstrip('.')


def show(courses, budget, used, plan):
    weighted = before = after = total = 0
    for c, (gain, allocation) in zip(courses, plan):
        start, end = c.grade(), c.grade(gain)
        total += c.credits
        weighted += (end - start) * c.credits
        before += c.credits if start >= c.threshold else 0
        earned = c.credits if end >= c.threshold else 0
        after += earned
        print(f'\n{c.name}：{sum(allocation)} 分钟，卷面 {c.exam} → {c.exam + gain}，'
              f'总评 {fmt(start)} → {fmt(end)}，预计获得 {fmt(earned)}/{fmt(c.credits)} 学分')
        for topic, minutes in zip(c.topics, allocation):
            status = '暂缓' if not minutes else '完整' if minutes == topic.minutes else '部分'
            print(f'  {topic.name}：{minutes}/{topic.minutes} 分钟（{status}）')
    print(f'\n用时 {used}/{budget} 分钟，剩余 {budget - used} 分钟')
    print(f'加权收益 {fmt(weighted)}，所选课程加权平均分提高 {fmt(weighted / total)} 分')
    print(f'预计学分 {fmt(before)} → {fmt(after)} / {fmt(total)}，新增 {fmt(after - before)} 学分')


def number(label, low=0, high=None, default=None, decimal=False):
    while True:
        raw = input(label + (f' [{default}]' if default is not None else '') + '：').strip()
        if not raw and default is not None:
            raw = str(default)
        try:
            value = Fraction(raw) if decimal else int(raw)
            if value >= low and (high is None or value <= high):
                return value
        except (ValueError, ZeroDivisionError):
            pass
        bounds = f'{low}–{high}' if high is not None else f'至少为 {low}'
        print(f'请输入{bounds}的{"数字" if decimal else "整数"}。')


def name(label):
    while True:
        text = input(label + '：').strip()
        if text:
            return text
        print('名称不能为空。')


def read_course(index):
    title = name(f'\n第 {index} 门科目名')
    credits = number('学分（正数）', decimal=True)
    while credits == 0:
        credits = number('学分必须大于 0，请重新输入', decimal=True)
    weight = number('期末占比（百分数，如 60）', 0, 100, decimal=True) / 100
    usual = number('平时估分（百分制）', 0, 100, 75, decimal=True)
    exam = number('当前卷面估分（整数）', 0, 100)
    threshold = number('总评及格线', 1, 100, 60, decimal=True)
    topics = []
    for i in range(number('知识点数量', default=1)):
        topic = name(f'  知识点 {i + 1} 名称')
        minutes = number('  完整复习耗时（分钟）', 1)
        gain = number('  完整复习预计卷面增益（分）', 1, 100)
        topics.append(Topic(topic, minutes, gain))
    return Course(title, credits, weight, usual, exam, threshold, tuple(topics))


def main():
    print('总评 = 平时估分 × (1 − 期末占比) + 卷面估分 × 期末占比')
    print('总评达到及格线即获全部学分，不设卷面最低分。按未舍入总评判断，显示最多四位小数。')
    print('各知识点按分钟比例折算卷面增益并向下取整，卷面最高 100 分。')
    print('两策略先比较首要目标，再比较另一目标，最后优先用时更短。')
    if input('回车手动录入，输入 1 使用三科示例：').strip() == '1':
        courses = [
            Course('数据结构', 4, Fraction(60, 100), 70, 42, 60, (Topic('图论', 180, 18),)),
            Course('计算机网络', Fraction('3.5'), Fraction(70, 100), 65, 55, 60, (Topic('子网划分', 60, 5),)),
            Course('数据库', 3, Fraction(50, 100), 80, 75, 60, (Topic('SQL 查询', 240, 30),)),
        ]
    else:
        courses = [read_course(i + 1) for i in range(number('科目数量', 1))]
    for c in courses:
        print(f'{c.name}：{fmt(c.credits)} 学分，期末占 {fmt(c.weight * 100)}%，'
              f'平时 {fmt(c.usual)}，卷面 {c.exam}，总评及格线 {fmt(c.threshold)}')
        for t in c.topics:
            print(f'  {t.name}：{t.minutes} 分钟，卷面 +{t.gain}')
    while True:
        budget = number('总复习时间（分钟）', default=180)
        choices = [list(options(c, budget)) for c in courses]
        for goal, title in [('A', '加权成绩收益最大化'), ('B', '获得学分最大化')]:
            print(f'\n===== {goal}：{title} =====')
            show(courses, budget, *solve(choices, budget, goal))
        if input('\n输入 1 修改时间重算，回车退出：').strip() != '1':
            break


if __name__ == '__main__':
    try:
        main()
    except (EOFError, KeyboardInterrupt):
        print('\n已退出。')

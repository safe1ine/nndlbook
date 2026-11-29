// Chapter one uses the full network.py; the remaining examples need no datasets.
export const examples={
  2:'# 用链式法则计算一条连接的梯度\nx, w, target = 2.0, 0.5, 3.0\ny = w * x\nloss = (y - target) ** 2 / 2\ngrad = (y - target) * x\nprint("损失：", loss)\nprint("权重梯度：", grad)',
  3:'# 正确类别的概率越高，交叉熵越小\nfrom math import log\n\nfor p in [0.1, 0.5, 0.9]:\n    print(p, round(-log(p), 4))',
  4:'# 用两个阶跃函数组成一个窗口\ndef step(x):\n    return int(x >= 0)\n\nfor x in range(-2, 5):\n    print(x, step(x) - step(x - 3))',
  5:'# 连续相乘，观察梯度如何衰减\ngradient = 1.0\nfor layer in range(1, 7):\n    gradient *= 0.25\n    print(layer, gradient)',
  6:'# 长度为 2 的卷积核沿输入滑动\nsignal = [1, 2, 4, 3, 1]\nkernel = [1, -1]\noutput = []\nfor i in range(len(signal) - 1):\n    output.append(sum(signal[i+j]*k for j, k in enumerate(kernel)))\nprint(output)'
};

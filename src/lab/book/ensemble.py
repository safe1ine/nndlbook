"""第六章：训练五个 dropout 网络，用多数表决识别测试图像。"""
from conv import double_fc_dropout, ensemble, plot_errors

nets = double_fc_dropout(0.5, 0.5, 0.5, 5)
errors, predictions = ensemble(nets)
plot_errors(errors, predictions).show()

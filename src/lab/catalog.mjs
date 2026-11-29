// Filenames are also the import names in the reader's virtual working directory.
const sets={
  1:'network mnist_loader hidden_100 slow_learning large_learning_rate mnist_average_darkness mnist_svm',
  2:'gradient_check network mnist_loader',
  3:'network2 cross_entropy overfit_1000 regularize_1000 regularize_full regularize_100_units large_weights scaled_weights monitor_metrics bad_parameters debug_baseline debug_lambda debug_eta_large debug_eta_small overfitting more_data weight_initialization mnist_loader',
  4:'approximate_function',
  5:'depth_1 depth_2 depth_3 depth_4 generate_gradient network2 mnist_loader',
  6:'shallow one_conv two_conv relu_conv augmented_conv double_fc dropout ensemble conv expand_mnist network3 network3_theano mnist_loader'
};
const titles={network:'教材网络 · 30 轮 MNIST',mnist_loader:'读取完整 MNIST',hidden_100:'100 个隐藏神经元',slow_learning:'学习率 0.001',large_learning_rate:'学习率 100',mnist_average_darkness:'平均灰度基线',mnist_svm:'支持向量机基线',gradient_check:'反向传播与数值梯度',network2:'改进的网络实现',cross_entropy:'交叉熵',overfit_1000:'观察过拟合 · 400 轮',regularize_1000:'正则化 · 1,000 张',regularize_full:'正则化 · 完整数据',regularize_100_units:'正则化 · 100 个隐藏元',large_weights:'大权重初始化',scaled_weights:'按输入数缩放权重',monitor_metrics:'监测代价与准确数',bad_parameters:'不合适的超参数',debug_baseline:'调参 · 简化网络',debug_lambda:'调参 · 正则化系数',debug_eta_large:'调参 · 高学习率',debug_eta_small:'调参 · 降低学习率',overfitting:'绘图 · 过拟合',more_data:'绘图 · 数据量与 SVM',weight_initialization:'绘图 · 权重初始化',approximate_function:'用窗口逼近目标函数',depth_1:'一个隐藏层',depth_2:'两个隐藏层',depth_3:'三个隐藏层',depth_4:'四个隐藏层',generate_gradient:'测量各层梯度',shallow:'全连接网络',one_conv:'一层卷积',two_conv:'两层卷积',relu_conv:'ReLU 与正则化',augmented_conv:'平移扩充数据',double_fc:'两个全连接层',dropout:'Dropout',ensemble:'五个网络多数表决',conv:'作者的整套卷积实验',expand_mnist:'生成 250,000 张训练图',network3:'浏览器 NumPy 移植',network3_theano:'原书 Theano 源码 · 仅供对照'};
const plot=new Set('overfitting more_data weight_initialization approximate_function generate_gradient conv ensemble'.split(' '));
export const catalog=Object.fromEntries(Object.entries(sets).map(([key,s])=>[key,s.split(' ').map(name=>({
  name:name+'.py',title:titles[name],reference:name==='network3_theano',
  long:!['gradient_check','approximate_function','mnist_loader','expand_mnist','network3'].includes(name),
  packages:[...(plot.has(name)?['matplotlib']:[]),...(['mnist_svm','more_data'].includes(name)?['scikit-learn']:[])]
}))]));

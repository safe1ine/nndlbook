export const mnistFiles=['train','t10k'].flatMap(split=>['images-idx3','labels-idx1'].map(kind=>split+'-'+kind+'-ubyte.gz'));
